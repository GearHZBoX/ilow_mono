import ee from 'event-emitter';
import { getMediaStream } from '../../utils/im';
import { VideoStreamProcessor } from './BackgroundBlur';
import {
  SignalType,
  IReturn,
  IWsMessage,
  VerifiedIWsMessage,
  PromiseMaybe,
  preprocessWsResponse,
  ClientEventType,
  CommunicationType,
  BaseFactoryOptions,
  WsFactoryOptions,
  CustomFactoryOptions,
  FactoryOptions,
  IRtcConnectionInterface,
  IRtcClientInterface,
} from '../../types/rtc';
import * as sdpTransform from 'sdp-transform';

class IRtcConnection implements IRtcConnectionInterface {
  // 单个 RTCPeerConnection 实例用于双向通信
  pc: RTCPeerConnection;
  // 本地流
  localStream: MediaStream;
  iceServers: RTCIceServer[];
  target: string;
  // 是否为发起方
  isInitiator: boolean = false;

  candidates: RTCIceCandidate[] = [];

  // ICE candidate 收集完成的 Promise
  candidatesPromise: Promise<void>;
  private resolveCandidates!: () => void;
  private makingOffer: boolean = false;

  emitter = ee();
  // 会话描述
  offer?: RTCSessionDescriptionInit;
  answer?: RTCSessionDescriptionInit;

  bind(localStream: MediaStream) {
    this.localStream = localStream.clone();
    // 初始化 Promise
    this.candidatesPromise = new Promise((resolve) => {
      this.resolveCandidates = resolve;
    });
    return this;
  }

  init(iceServers: RTCIceServer[]) {
    this.iceServers = iceServers;
    this.initPeerConnection();
  }

  initPeerConnection() {
    this.pc = new RTCPeerConnection({
      iceServers: this.iceServers,
    });

    // 添加本地媒体流轨道
    this.localStream.getTracks().forEach((track) => {
      console.log(track.kind, track.readyState);
      this.pc.addTrack(track, this.localStream);
    });

    let timerFlag = false;
    let timer: any;
    this.pc.onicecandidate = (event) => {
      if (event.candidate) {
        this.emitter.emit('candidate', event.candidate);
        this.candidates.push(event.candidate);
        if (!timerFlag) {
          timerFlag = true;
          timer = setTimeout(() => {
            // 收集首个候选3秒等待最多三秒，后续的候选通过 candidate 信令发送
            console.log('candidate get timeout', this.candidates);
            this.resolveCandidates();
          }, 3000);
        }
      } else {
        console.log('candidate collection done');
        this.resolveCandidates();
        clearTimeout(timer);
      }
    };

    this.pc.oniceconnectionstatechange = (event) => {
      console.log('connection state change', this.pc.iceConnectionState);
      if (this.pc.iceConnectionState === 'failed') {
        console.log('restartIce form ice connection failed');
        this.pc.restartIce();
      }
    };

    this.pc.onicegatheringstatechange = (event) => {
      console.log('gathering state change', this.pc.iceGatheringState);
    };
  }

  async createOffer(cb: any) {
    return new Promise((resolve, reject) => {
      this.pc.onnegotiationneeded = async (event) => {
        try {
          this.makingOffer = true;
          const offer = await this.pc.createOffer();
          const sdpObject = sdpTransform.parse(offer.sdp!);

          // 调整编码 仅保留 VP8 和 H264 编码
          /**
           * 96: VP8
           * 103: H264
           * 97: rtx
           * 45: av1
           * 98: vp9
           * 49: H265
           * 123: red
           * 125: ulpfec
           */
          const supportedCodecs = [96, 103];
          sdpObject.media.forEach((media) => {
            if (media.type === 'video') {
              // 1. 过滤 rtp 和 fmtp
              const newRtp = media.rtp.filter((item) =>
                supportedCodecs.includes(item.payload),
              );
              media.rtp = newRtp;

              if (media.fmtp) {
                media.fmtp = media.fmtp.filter((item) =>
                  supportedCodecs.includes(item.payload),
                );
              }

              // 2. 保留相关的 rtcp-fb
              if (media.rtcpFb) {
                media.rtcpFb = media.rtcpFb.filter((item) =>
                  supportedCodecs.includes(item.payload),
                );
              }

              // 3. 更新 payloads
              media.payloads = newRtp.map((item) => item.payload).join(' ');
            }
          });

          console.log('local sdpObject', sdpObject);
          await this.pc.setLocalDescription({
            type: 'offer',
            sdp: sdpTransform.write(sdpObject),
          });
          resolve(this.pc.localDescription!);
          cb(this.pc.localDescription);
        } catch (err) {
          console.error(err);
          reject(err);
        } finally {
          this.makingOffer = false;
        }
      };
    });
  }

  async createAnswer() {
    const answer = await this.pc.createAnswer();
    await this.pc.setLocalDescription(answer);
    this.answer = answer;
    return answer;
  }

  async receiveAnswer(
    answer: RTCSessionDescriptionInit,
    candidates: RTCIceCandidate[],
  ) {
    await this.pc.setRemoteDescription(answer);
    candidates.forEach((candidate) => {
      this.pc.addIceCandidate(candidate);
    });
  }

  async receiveOffer(
    offer: RTCSessionDescriptionInit,
    candidates: RTCIceCandidate[],
  ) {
    await this.pc.setRemoteDescription(offer);
    candidates.forEach((candidate) => {
      this.pc.addIceCandidate(candidate);
    });
    const answer = await this.createAnswer();
    return answer;
  }
}

export class IRtcClient implements IRtcClientInterface {
  connections: IRtcConnection[] = [];
  iceServers: RTCIceServer[];
  id: string;
  registerState: 'pending' | 'registered' | 'unregistered' | 'init' = 'init';
  send: (message: IWsMessage) => Promise<IReturn | void>;
  localStream: MediaStream;
  getVideoElement: (target: string) => HTMLVideoElement;
  addVideoElement: (target: string) => PromiseMaybe<HTMLVideoElement>;
  videoProcessor: VideoStreamProcessor;

  originalStream: MediaStream;

  emitter = ee();

  constructor(
    send: (message: IWsMessage) => Promise<IReturn | void>,
    localStream: MediaStream,
    iceServers: RTCIceServer[],
    getVideoElement: (target: string) => HTMLVideoElement,
    addVideoElement: (target: string) => PromiseMaybe<HTMLVideoElement>,
  ) {
    this.send = send;
    this.localStream = localStream;
    this.originalStream = localStream.clone(); // 保存原始流的副本
    this.iceServers = iceServers;
    this.id = Math.random().toString(36).substring(2, 15);
    this.getVideoElement = getVideoElement;
    this.addVideoElement = addVideoElement;
  }

  /**
   * 处理主动推送的消息，比如对端 ICE 信息等
   * @param message
   */
  handleMessage(message: VerifiedIWsMessage) {
    const { signal, data } = message;
    switch (signal) {
      case SignalType.Establish:
        this.handleEstablishMessage(message);
        break;
      case SignalType.ClientsList:
        // 当收到客户端列表时，触发事件
        if (data?.clients) {
          this.emitter.emit('clientsList', data.clients);
        }
        break;
      case SignalType.Close:
        console.log('receive close message', message);
        const conn = this.connections.find(
          (conn) => conn.target === message.data?.source,
        );
        if (conn) {
          this.closeConnection(conn, true);
          this.emitter.emit('closeRemote', message.data);
        }
        break;
      default:
        console.error('Unknown signal', signal);
        break;
    }
  }

  stop() {
    this.connections.forEach((connection) => {
      this.closeConnection(connection);
    });
    this.localStream?.getTracks().forEach((track) => {
      track.stop();
      this.localStream.removeTrack(track);
    });
    this.send({
      signal: SignalType.Unregister,
      single: true,
      data: {
        source: this.id,
      },
    });
    // @ts-ignore
    this.localStream = null;
    this.emitter.emit('stop');
  }

  generateMessageId() {
    return `${this.id || 'mid'}-${Math.random().toString(36).substring(2, 15)}`;
  }

  /**
   * Establish a connection with a target client
   * @param target - The id of the target client
   */
  async establish(target: string, connection?: IRtcConnection) {
    if (!connection) {
      connection = await this.createConnection(this.localStream, target);
    }
    // 等待 peerConnection 的 ICE candidate 收集完成
    await connection.createOffer(async (offer) => {
      await connection.candidatesPromise;
      // 发起建连请求，服务端转发 offer 到目标客户端并回传目标客户端的 answer
      console.log('send establish offer to', target);
      const res = await this.send({
        signal: SignalType.Establish,
        mid: this.generateMessageId(),
        data: {
          target,
          payload: {
            offer,
            candidates: connection.candidates,
          },
        },
      });
      if (res?.success) {
        console.log('succeed to establish with', target);
        await connection.receiveAnswer(
          res.data.payload.answer,
          res.data.payload.candidates,
        );
      } else {
        console.error('Failed to establish connection', target);
      }
    });
  }

  /**
   * 收到建连请求，接收 offer 并回复 answer 与 ICE candidate
   * @param message
   * @returns
   */
  async handleEstablishMessage(message: VerifiedIWsMessage) {
    const { target, payload, source } = message.data!;
    console.log('receive establish signal from', source);
    if (!this.localStream) {
      console.error('Local stream not found');
      return;
    }
    let connection = this.connections.find(
      (c) => c.target === source,
    ) as IRtcConnection;
    // 是否为主动发起的一方
    let isPositive = false;
    if (!connection) {
      // 初始化连接对象
      connection = await this.createConnection(this.localStream, source);
    } else {
      isPositive = true;
    }
    // 接收 offer
    const answer = await connection.receiveOffer(
      payload.offer,
      payload.candidates,
    );
    // 等待 peerConnection 的 ICE candidate 收集完成
    await connection.candidatesPromise;
    // 回复服务端，服务端转发 answer 与 ICE candidate 到发起的客户端端
    console.log('send establishing signal to server');
    await this.send({
      signal: SignalType.Establishing,
      mid: message.mid,
      single: true,
      data: {
        payload: {
          answer,
          candidates: connection.candidates,
        },
      },
    });
    if (!isPositive) {
      // 如果不是主动发起方，则建立连接
      await this.establish(source, connection);
    }
  }

  /**
   * Register the client with the server
   * @param id - The id of the client
   */
  async register() {
    if (this.registerState === 'registered') {
      console.log('Client already registered');
      return;
    }
    if (this.registerState === 'pending') {
      console.log('Client is registering');
      return;
    }
    this.registerState = 'pending';
    const res = await this.send({
      signal: SignalType.Register,
      data: {
        source: this.id,
      },
    });
    if (res?.success) {
      this.id = res.data.id;
      this.registerState = 'registered';
    }
  }

  /**
   * Get all available clients from the server
   * @returns Promise with array of client IDs
   */
  async getAvailableClients(): Promise<string[]> {
    const res = await this.send({
      signal: SignalType.GetClients,
      mid: this.generateMessageId(),
      data: {
        source: this.id,
      },
    });

    if (res?.success && res.data?.clients) {
      return res.data.clients;
    }
    return [];
  }

  /**
   * 创建连接对象，会绑定流对象并初始化 peerConnection
   * @param localStream
   * @returns
   */
  async createConnection(
    localStream: MediaStream,
    target: string,
  ): Promise<IRtcConnection> {
    const connection = new IRtcConnection();
    connection.bind(localStream);
    connection.target = target;
    connection.init(this.iceServers);
    // 远端视频播放入口
    let elementExists = false;
    let videoCreateResolve: any = null;
    let videoCreatePromise = new Promise<any>((resolve) => {
      videoCreateResolve = resolve;
    });
    connection.pc.ontrack = async (event) => {
      let video = this.getVideoElement(target);
      if (!video && !elementExists) {
        elementExists = true;
        video = await this.addVideoElement(target);
        videoCreateResolve(video);
      }
      console.log('receive track from', target);
      video = video || (await videoCreatePromise);
      video.srcObject = event.streams[0];
      video.autoplay = true;
      video.oncanplay = () => {
        video.play();
      };
    };
    this.connections.push(connection);
    return connection;
  }

  closeConnection(connection: IRtcConnection, passive = false) {
    // 主动断开方才发送关闭消息
    if (!passive) {
      this.send({
        signal: SignalType.Close,
        single: true,
        data: {
          target: connection.target,
          source: this.id,
        },
      });
    }
    connection.pc.close();
    connection.pc.getSenders().forEach((sender) => {
      if (sender.track) sender.track.stop();
    });
    connection.pc.onicecandidate = null;
    connection.pc.ontrack = null;
    this.connections = this.connections.filter((c) => c !== connection);
  }

  on(event: ClientEventType, listener: ee.EventListener) {
    this.emitter.on(event, listener);
  }

  off(event: ClientEventType, listener: ee.EventListener) {
    this.emitter.off(event, listener);
  }

  once(event: ClientEventType, listener: ee.EventListener) {
    this.emitter.once(event, listener);
  }

  /**
   * 启用背景虚化
   */
  async enableBackgroundBlur(): Promise<void> {
    if (!this.videoProcessor) {
      this.videoProcessor = new VideoStreamProcessor();
    }

    try {
      const processedStream = await this.videoProcessor.processStream(
        this.originalStream,
      );

      // 更新所有连接的视频轨道
      this.connections.forEach((connection) => {
        const videoTrack = processedStream.getVideoTracks()[0];
        const sender = connection.pc
          .getSenders()
          .find((s) => s.track && s.track.kind === 'video');
        if (sender && videoTrack) {
          sender.replaceTrack(videoTrack);
        }
      });

      this.localStream = processedStream;
      this.videoProcessor.setBlurEnabled(true);
    } catch (error) {
      console.error('启用背景虚化失败:', error);
      throw error;
    }
  }

  /**
   * 禁用背景虚化
   */
  async disableBackgroundBlur(): Promise<void> {
    if (this.videoProcessor) {
      this.videoProcessor.setBlurEnabled(false);

      // 恢复原始视频轨道
      this.connections.forEach((connection) => {
        const originalVideoTrack = this.originalStream.getVideoTracks()[0];
        const sender = connection.pc
          .getSenders()
          .find((s) => s.track && s.track.kind === 'video');
        if (sender && originalVideoTrack) {
          sender.replaceTrack(originalVideoTrack);
        }
      });

      this.localStream = this.originalStream;
    }
  }

  /**
   * 设置虚化程度
   */
  setBlurAmount(amount: number): void {
    if (this.videoProcessor) {
      this.videoProcessor.setBlurAmount(amount);
    }
  }

  /**
   * 获取视频处理器
   */
  getVideoProcessor(): VideoStreamProcessor | null {
    return this.videoProcessor;
  }
}

// 使用从 rtc.ts 导入的类型定义

export class IRtcClientFactory {
  static async create(options: FactoryOptions) {
    switch (options.communicationType) {
      case CommunicationType.websocket:
        return IRtcClientFactory.createWs(options);
      case CommunicationType.custom:
        break;
    }
  }

  static ws: WebSocket;

  static async createWs(options: WsFactoryOptions) {
    let {
      ws,
      url,
      iceServers,
      getVideoElement,
      getSelfPlayer,
      addVideoElement,
    } = options;
    if (!ws && !url) {
      throw new Error('Either ws or url must be provided');
    }
    if (!ws) {
      if (!IRtcClientFactory.ws) {
        IRtcClientFactory.ws = new WebSocket(url!);
      }
      ws = IRtcClientFactory.ws;
    }
    const localStream = await getMediaStream();
    if (!localStream) {
      throw new Error('get local media failed');
    }
    // 绑定本地播放器
    const localPlayer = getSelfPlayer();
    localPlayer.srcObject = localStream;
    localPlayer.oncanplay = () => {
      localPlayer.play();
    };
    const client = new IRtcClient(
      (message: IWsMessage) => {
        const data = message.data || {};
        const abortController = new AbortController();
        // message id is used to match the response with the request
        const mid = message.mid;
        message.data = Object.assign({}, data, {
          source: client.id,
        });
        ws.send(JSON.stringify(message));
        if (message.single) {
          return Promise.resolve();
        }
        return new Promise((resolve) => {
          ws.addEventListener(
            'message',
            async (event) => {
              const message = await preprocessWsResponse(event.data);
              if (
                message.signal === SignalType.Response &&
                message.mid === mid
              ) {
                resolve(message);
                abortController.abort();
              }
            },
            {
              signal: abortController.signal,
            },
          );
        });
      },
      localStream,
      iceServers,
      getVideoElement,
      addVideoElement,
    );

    ws.addEventListener('message', async (event) => {
      const message = await preprocessWsResponse(event.data);
      if (message.data?.target === client.id || message.data?.target === '*') {
        client.handleMessage(message);
      }
    });

    client.register();

    const heartbeatInterval = setInterval(() => {
      client.send({
        single: true,
        signal: SignalType.Heartbeat,
      });
    }, 25000);

    ws.addEventListener('close', () => {
      clearInterval(heartbeatInterval);
    });

    // 关闭本地播放器
    client.once('stop', () => {
      localPlayer.srcObject = null;
      ws.close();
    });

    ws.onopen = () => {
      client.register();
    };

    window.addEventListener('beforeunload', () => {
      client.stop();
    });

    return client;
  }

  static createCustom(options: CustomFactoryOptions) {}
}

export default IRtcClientFactory;
