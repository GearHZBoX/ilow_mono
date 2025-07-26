import ee from 'event-emitter';
import { getMediaStream } from '../../utils/im';

enum SignalType {
  Candidate = 'candidate',
  Register = 'register',
  Unregister = 'unregister',
  Establish = 'establish',
  Establishing = 'establishing',
  Response = 'response',
}

interface IReturn<T = any> {
  success: boolean;
  data?: T;
  error?: string;
}

interface IData<T = any> {
  target?: string;
  source?: string;
  payload?: T;
}

interface IWsMessage<T = IData> {
  signal: SignalType;
  single?: boolean;
  mid?: string;
  data?: T;
}

type VerifiedIWsMessage = IWsMessage<Required<IData>>;

type PromiseMaybe<T> = T | Promise<T>;

async function preprocessWsResponse(data: any) {
  if (data instanceof Blob) {
    return JSON.parse(await data.text());
  }
  return JSON.parse(data);
}

class IRtcConnection {
  // 推送端
  localPC: RTCPeerConnection;
  // 接收端
  remotePC: RTCPeerConnection;
  // 本地流
  localStream: MediaStream;
  iceServers: RTCIceServer[];
  target: string;

  localCandidates: RTCIceCandidate[] = [];
  remoteCandidates: RTCIceCandidate[] = [];

  // ICE candidate 收集完成的 Promise
  localCandidatesPromise: Promise<void>;
  remoteCandidatesPromise: Promise<void>;
  private resolveLocalCandidates!: () => void;
  private resolveRemoteCandidates!: () => void;

  emitter = ee();
  // 发起端才会有 offer
  offer?: RTCSessionDescriptionInit;
  // 接收端才会有 answer
  answer?: RTCSessionDescriptionInit;

  bind(localStream: MediaStream) {
    this.localStream = localStream.clone();
    // 初始化 Promise
    this.localCandidatesPromise = new Promise((resolve) => {
      this.resolveLocalCandidates = resolve;
    });
    this.remoteCandidatesPromise = new Promise((resolve) => {
      this.resolveRemoteCandidates = resolve;
    });
    return this;
  }

  init(iceServers: RTCIceServer[]) {
    this.iceServers = iceServers;

    this.initLocal();
    this.initRemote();
  }

  initLocal() {
    this.localPC = new RTCPeerConnection({
      iceServers: this.iceServers,
    });
    this.localStream.getTracks().forEach((track) => {
      console.log(track.kind, track.readyState);
      this.localPC.addTrack(track, this.localStream);
    });

    let timerFlag = false;
    let timer: any;
    this.localPC.onicecandidate = (event) => {
      if (event.candidate) {
        this.emitter.emit('localCandidate', event.candidate);
        this.localCandidates.push(event.candidate);
        if (!timerFlag) {
          timerFlag = true;
          timer = setTimeout(() => {
            // 收集首个候选3秒等待最多三秒，后续的候选通过 candidate 信令发送
            console.log('local candidate get timeout', this.localCandidates);
            this.resolveLocalCandidates();
          }, 3000);
        }
      } else {
        console.log('local candidate done');
        this.resolveLocalCandidates();
        clearTimeout(timer);
      }
    };
    this.localPC.oniceconnectionstatechange = (event) => {
      console.log('local connection state change', event);
    };

    this.localPC.onicegatheringstatechange = (event) => {
      console.log('local gathering state change', event);
    };
  }

  initRemote() {
    this.remotePC = new RTCPeerConnection({
      iceServers: this.iceServers,
    });
    this.remotePC.onicecandidate = (event) => {
      if (event.candidate) {
        this.emitter.emit('remoteCandidate', event.candidate);
        this.remoteCandidates.push(event.candidate);
      } else {
        console.log('remote candidate done');
        this.resolveRemoteCandidates();
      }
    };

    // this.remotePC.addEventListener('track', (event) => {
    //   console.log('remote track', event);
    //   this.emitter.emit('remoteTrack', event.streams[0]);
    // });
  }

  async createOffer() {
    const offer = await this.localPC.createOffer();
    await this.localPC.setLocalDescription(offer);
    this.offer = offer;
    return offer;
  }

  private async createAnswer() {
    const answer = await this.remotePC.createAnswer();
    await this.remotePC.setLocalDescription(answer);
    this.answer = answer;
    return answer;
  }

  async receiveAnswer(
    answer: RTCSessionDescriptionInit,
    candidates: RTCIceCandidate[],
  ) {
    await this.localPC.setRemoteDescription(answer);
    candidates.forEach((candidate) => {
      this.localPC.addIceCandidate(candidate);
    });
  }

  async receiveOffer(
    offer: RTCSessionDescriptionInit,
    candidates: RTCIceCandidate[],
  ) {
    await this.remotePC.setRemoteDescription(offer);
    candidates.forEach((candidate) => {
      this.remotePC.addIceCandidate(candidate);
    });
    const answer = await this.createAnswer();
    return answer;
  }
}

type ClientEventType = 'stop';

export class IRtcClient {
  connections: IRtcConnection[] = [];
  iceServers: RTCIceServer[];
  id: string;
  registerState: 'pending' | 'registered' | 'unregistered' | 'init' = 'init';
  send: (message: IWsMessage) => Promise<IReturn | void>;
  localStream: MediaStream;
  getVideoElement: (target: string) => HTMLVideoElement;
  addVideoElement: (target: string) => PromiseMaybe<HTMLVideoElement>;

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
      default:
        console.error('Unknown signal', signal);
        break;
    }
  }

  stop() {
    this.connections.forEach((connection) => {
      this.closeConnection(connection);
    });
    this.localStream.getTracks().forEach((track) => {
      track.stop();
      this.localStream.removeTrack(track);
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
    // 等待 local peerConnection 的 ICE candidate 收集完成
    const offer = await connection.createOffer();
    await connection.localCandidatesPromise;
    // 发起建连请求，服务端转发 offer 到目标客户端并回传目标客户端的 answer
    console.log('send establish offer to', target);
    const res = await this.send({
      signal: SignalType.Establish,
      mid: this.generateMessageId(),
      data: {
        target,
        payload: {
          offer,
          candidates: connection.localCandidates,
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
  }

  /**
   * 收到建连请求，接收 offer 并回复 answer 与 remote peerConnection 的 ICE candidate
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
    let connection = this.connections.find((c) => c.target === source);
    // 是否为主动发起的一方
    let isPositive = false;
    if (!connection) {
      // 初始化连接对象
      connection = await this.createConnection(this.localStream, source);
    } else {
      isPositive = true;
    }
    // 接收 offer，
    const answer = await connection.receiveOffer(
      payload.offer,
      payload.candidates,
    );
    // 等待 remote peerConnection 的 ICE candidate 收集完成
    await connection.remoteCandidatesPromise;
    // 回复服务端，服务端转发 answer 与 remote peerConnection 的 ICE candidate 到发起的客户端端
    console.log('send establishing signal to server');
    await this.send({
      signal: SignalType.Establishing,
      mid: message.mid,
      single: true,
      data: {
        payload: {
          answer,
          candidates: connection.remoteCandidates,
        },
      },
    });
    if (!isPositive) {
      // 连接本机 localPC 与 远端 remotePC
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
   * 创建连接对象，会绑定流对象并初始化 localPeerConnection
   * @param localStream
   * @returns
   */
  async createConnection(localStream: MediaStream, target: string) {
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
    connection.remotePC.ontrack = async (event) => {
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

  closeConnection(connection: IRtcConnection) {
    connection.localPC.close();
    connection.remotePC.close();
    connection.localPC.getSenders().forEach((sender) => {
      if (sender.track) sender.track.stop();
    });
    connection.remotePC.getSenders().forEach((sender) => {
      if (sender.track) sender.track.stop();
    });
    connection.localPC.onicecandidate = null;
    connection.localPC.ontrack = null;
    connection.remotePC.onicecandidate = null;
    connection.remotePC.ontrack = null;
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
}

enum CommunicationType {
  websocket = 'websocket',
  custom = 'custom',
}

interface BaseFactoryOptions {
  iceServers: RTCIceServer[];
  getVideoElement: (target: string) => HTMLVideoElement;
  addVideoElement: (
    target: string,
  ) => HTMLVideoElement | Promise<HTMLVideoElement>;
  getSelfPlayer: () => HTMLVideoElement;
}

interface WsFactoryOptions extends BaseFactoryOptions {
  communicationType: keyof typeof CommunicationType;
  ws?: WebSocket;
  url: string;
}

interface CustomFactoryOptions extends BaseFactoryOptions {
  communicationType: CommunicationType.custom;
}

type FactoryOptions = WsFactoryOptions | CustomFactoryOptions;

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
        IRtcClientFactory.ws = new WebSocket(url);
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

    // 关闭本地播放器
    client.once('stop', () => {
      localPlayer.srcObject = null;
    });

    ws.onopen = () => {
      client.register();
    };

    return client;
  }

  static createCustom(options: CustomFactoryOptions) {}
}

export default IRtcClientFactory;
