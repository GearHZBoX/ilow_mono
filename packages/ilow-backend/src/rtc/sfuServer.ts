import * as mediasoup from "mediasoup";
import WebSocket from "ws";
import {
  Worker,
  Router,
  WebRtcTransport,
  Producer,
  Consumer,
  MediaKind,
  RtpCodecCapability,
} from "mediasoup/node/lib/types";
import * as os from "os";

// 定义信令消息类型
enum SignalType {
  Connect = "connect",
  Connected = "connected",
  GetRouterRtpCapabilities = "getRouterRtpCapabilities",
  RouterRtpCapabilities = "routerRtpCapabilities",
  CreateTransport = "createTransport",
  TransportCreated = "transportCreated",
  ConnectTransport = "connectTransport",
  TransportConnected = "transportConnected",
  Produce = "produce",
  Produced = "produced",
  GetProducers = "getProducers",
  ProducersList = "producersList",
  Subscribe = "subscribe",
  Subscribed = "subscribed",
  NewProducer = "newProducer",
  ProducerClosed = "producerClosed",
  Heartbeat = "heartbeat",
  HeartbeatAck = "heartbeat_ack",
}

// 定义客户端接口
interface Client {
  id: string;
  ws: WebSocket;
  device: {
    rtpCapabilities?: any;
  };
  transports: Map<string, WebRtcTransport>;
  producers: Map<string, Producer>;
  consumers: Map<string, Consumer>;
  lastHeartbeat: number;
  heartbeatTimeout?: NodeJS.Timeout;
}

export class SfuServer {
  private wss: WebSocket.Server;
  private worker!: Worker; // 使用!表示会在init方法中初始化
  private router!: Router; // 使用!表示会在init方法中初始化
  private clients: Map<string, Client> = new Map();

  // 心跳配置
  private heartbeatInterval = 30000; // 30秒发送一次心跳
  private heartbeatTimeout = 60000; // 60秒没有响应则断开连接

  private iceServers = [
    {
      urls: "stun:stun.l.google.com:19302",
    },
    {
      urls: "turn:ilowent.com:3478",
      username: "ilowent",
      credential: "SpritBabe@123456",
    },
  ];

  // mediasoup 配置
  private config = {
    worker: {
      rtcMinPort: 10000,
      rtcMaxPort: 10100,
      logLevel: "warn",
    },
    router: {
      mediaCodecs: [
        {
          kind: "audio" as MediaKind,
          mimeType: "audio/opus",
          clockRate: 48000,
          channels: 2,
        },
        {
          kind: "video" as MediaKind,
          mimeType: "video/VP8",
          clockRate: 90000,
          parameters: {
            "x-google-start-bitrate": 1000,
          },
        },
        {
          kind: "video" as MediaKind,
          mimeType: "video/h264",
          clockRate: 90000,
          parameters: {
            "packetization-mode": 1,
            "profile-level-id": "42e01f",
            "level-asymmetry-allowed": 1,
          },
        },
      ] as RtpCodecCapability[],
    },
    webRtcTransport: {
      listenIps: [
        {
          ip: "0.0.0.0",
          announcedIp: null as string | null, // 将在构造函数中设置
        },
      ],
      initialAvailableOutgoingBitrate: 1000000,
      enableUdp: true,
      enableTcp: true,
      preferUdp: true,
    },
  };

  constructor(port: number = 4002) {
    // 设置announcedIp
    this.config.webRtcTransport.listenIps[0].announcedIp = this.getLocalIp();

    this.wss = new WebSocket.Server({ port });
    this.init();
  }

  // 获取本地IP地址
  private getLocalIp(): string {
    const interfaces = os.networkInterfaces();
    for (const name of Object.keys(interfaces)) {
      const ifaces = interfaces[name];
      if (ifaces) {
        for (const iface of ifaces) {
          if (iface.family === "IPv4" && !iface.internal) {
            return iface.address;
          }
        }
      }
    }
    return "127.0.0.1";
  }

  // 初始化 mediasoup worker 和 router
  private async init() {
    try {
      console.log("初始化 mediasoup worker...");
      this.worker = await mediasoup.createWorker({
        logLevel: this.config.worker.logLevel as mediasoup.types.WorkerLogLevel,
        rtcMinPort: this.config.worker.rtcMinPort,
        rtcMaxPort: this.config.worker.rtcMaxPort,
      });

      this.worker.on("died", () => {
        console.error("mediasoup worker 已终止，2秒后退出...");
        setTimeout(() => process.exit(1), 2000);
      });

      console.log("创建 mediasoup router...");
      this.router = await this.worker.createRouter({
        mediaCodecs: this.config.router.mediaCodecs,
      });

      console.log("设置 WebSocket 服务器...");
      this.setupWebSocketServer();

      // 启动心跳检查
      console.log("启动心跳检查机制...");
      this.startHeartbeatCheck();

      this.wss.on("listening", () => {
        const address = this.wss.address();
        if (address && typeof address !== "string") {
          console.log(`SFU 服务器已在端口 ${address.port} 上启动`);
        }
      });
    } catch (error) {
      console.error("初始化 mediasoup 失败:", error);
      process.exit(1);
    }
  }

  // 设置 WebSocket 服务器
  private setupWebSocketServer() {
    this.wss.on("connection", (ws) => {
      console.log("新的 WebSocket 连接");

      ws.on("message", async (message) => {
        try {
          const msg = JSON.parse(message.toString());
          console.log(`收到消息: ${msg.type}`);

          // 任何消息都可以视为心跳活动
          const clientId = this.getClientIdByWs(ws);
          if (clientId) {
            const client = this.clients.get(clientId);
            if (client) {
              client.lastHeartbeat = Date.now();
              // 重置心跳超时
              this.setupHeartbeat(clientId);
            }
          }

          switch (msg.type) {
            case SignalType.Connect:
              await this.handleConnect(ws, msg);
              break;
            case SignalType.GetRouterRtpCapabilities:
              this.handleGetRouterRtpCapabilities(ws);
              break;
            case SignalType.CreateTransport:
              await this.handleCreateTransport(ws, msg);
              break;
            case SignalType.ConnectTransport:
              await this.handleConnectTransport(ws, msg);
              break;
            case SignalType.Produce:
              await this.handleProduce(ws, msg);
              break;
            case SignalType.GetProducers:
              await this.handleGetProducers(ws);
              break;
            case SignalType.Subscribe:
              await this.handleSubscribe(ws, msg);
              break;
            case SignalType.Heartbeat:
              this.handleHeartbeat(ws);
              break;
          }
        } catch (error) {
          console.error("处理消息时出错:", error);
        }
      });

      ws.on("close", () => {
        console.log("WebSocket 连接已关闭");
        this.handleConnectionClosed(ws);
      });
    });
  }

  // 发送消息到客户端
  private sendMessage(ws: WebSocket, message: any) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(message));
    }
  }

  // 处理客户端连接请求
  private async handleConnect(ws: WebSocket, msg: any) {
    const clientId = msg.data?.clientId || `client-${Date.now()}`;

    const client: Client = {
      id: clientId,
      ws,
      device: {},
      transports: new Map(),
      producers: new Map(),
      consumers: new Map(),
      lastHeartbeat: Date.now(),
    };

    this.clients.set(clientId, client);

    this.sendMessage(ws, {
      type: SignalType.Connected,
      data: { clientId },
    });

    console.log(`客户端 ${clientId} 已连接`);

    // 设置心跳检测
    this.setupHeartbeat(clientId);

    // 延迟发送生产者列表，确保客户端已准备好接收
    setTimeout(() => {
      this.handleGetProducers(ws);
    }, 1000);
  }

  // 设置客户端心跳检测
  private setupHeartbeat(clientId: string) {
    const client = this.clients.get(clientId);
    if (!client) return;

    // 清除之前的心跳超时计时器（如果存在）
    if (client.heartbeatTimeout) {
      clearTimeout(client.heartbeatTimeout);
    }

    // 设置新的心跳超时计时器
    client.heartbeatTimeout = setTimeout(() => {
      console.log(`客户端 ${clientId} 心跳超时，断开连接`);
      this.handleConnectionClosed(client.ws);
    }, this.heartbeatTimeout);
  }

  // 处理心跳消息
  private handleHeartbeat(ws: WebSocket) {
    const clientId = this.getClientIdByWs(ws);
    if (!clientId) return;

    const client = this.clients.get(clientId);
    if (!client) return;

    // 更新最后心跳时间
    client.lastHeartbeat = Date.now();

    // 重置心跳超时计时器
    this.setupHeartbeat(clientId);

    // 发送心跳确认
    this.sendMessage(ws, {
      type: SignalType.HeartbeatAck,
    });
  }

  // 处理获取路由器 RTP 能力请求
  private handleGetRouterRtpCapabilities(ws: WebSocket) {
    this.sendMessage(ws, {
      type: SignalType.RouterRtpCapabilities,
      data: this.router.rtpCapabilities,
    });
  }

  // 处理创建传输请求
  private async handleCreateTransport(ws: WebSocket, msg: any) {
    const clientId = this.getClientIdByWs(ws);
    if (!clientId) return;

    const client = this.clients.get(clientId);
    if (!client) return;

    const direction = msg.data?.direction;
    if (!direction) return;

    try {
      // 创建传输配置，不要在这里添加 iceServers，因为 mediasoup 的 WebRtcTransport 不接受这个参数
      const transport = await this.router.createWebRtcTransport(
        this.config.webRtcTransport
      );

      client.transports.set(transport.id, transport);

      transport.on("dtlsstatechange", (dtlsState) => {
        console.log(`传输 ${transport.id} 的 DTLS 状态变为 ${dtlsState}`);
        if (dtlsState === "closed") {
          transport.close();
        }
      });

      // 监听 ICE 连接状态变化
      transport.on("icestatechange", (iceState) => {
        console.log(`传输 ${transport.id} 的 ICE 状态变为 ${iceState}`);

        // 当 ICE 连接失败时记录日志，客户端会处理重启
        if (iceState === "failed") {
          console.warn(`传输 ${transport.id} 的 ICE 连接失败`);
        }
      });

      this.sendMessage(ws, {
        type: SignalType.TransportCreated,
        data: {
          id: transport.id,
          iceParameters: transport.iceParameters,
          iceCandidates: transport.iceCandidates,
          dtlsParameters: transport.dtlsParameters,
          direction,
        },
      });

      console.log(
        `为客户端 ${clientId} 创建了 ${direction} 传输 ${transport.id}`
      );
    } catch (error) {
      console.error("创建传输失败:", error);
    }
  }

  // 处理连接传输请求
  private async handleConnectTransport(ws: WebSocket, msg: any) {
    const clientId = this.getClientIdByWs(ws);
    if (!clientId) return;

    const client = this.clients.get(clientId);
    if (!client) return;

    const { transportId, dtlsParameters, direction } = msg.data || {};
    if (!transportId || !dtlsParameters) return;

    const transport = client.transports.get(transportId);
    if (!transport) return;

    try {
      await transport.connect({ dtlsParameters });

      this.sendMessage(ws, {
        type: SignalType.TransportConnected,
        data: { direction },
      });

      console.log(
        `客户端 ${clientId} 的 ${direction} 传输 ${transportId} 已连接`
      );
    } catch (error) {
      console.error("连接传输失败:", error);
    }
  }

  // 处理生产媒体请求
  private async handleProduce(ws: WebSocket, msg: any) {
    const clientId = this.getClientIdByWs(ws);
    if (!clientId) {
      console.error("无法找到客户端ID");
      return;
    }

    const client = this.clients.get(clientId);
    if (!client) {
      console.error(`找不到客户端 ${clientId}`);
      return;
    }

    const { transportId, kind, rtpParameters } = msg.data || {};
    if (!transportId || !kind || !rtpParameters) {
      console.error("缺少必要的参数");
      return;
    }

    const transport = client.transports.get(transportId);
    if (!transport) {
      console.error(`找不到传输 ${transportId}`);
      return;
    }

    try {
      console.log(`客户端 ${clientId} 正在创建 ${kind} 生产者...`);

      const producer = await transport.produce({
        kind: kind as MediaKind,
        rtpParameters,
      });

      client.producers.set(producer.id, producer);

      producer.on("transportclose", () => {
        console.log(`生产者 ${producer.id} 关闭，因为传输关闭`);
        producer.close();
        client.producers.delete(producer.id);
      });

      this.sendMessage(ws, {
        type: SignalType.Produced,
        data: { id: producer.id },
      });

      console.log(`客户端 ${clientId} 创建了 ${kind} 生产者 ${producer.id}`);

      // 通知其他客户端有新的生产者
      this.broadcastNewProducer(clientId, producer);

      // 延迟广播生产者列表更新
      setTimeout(() => {
        for (const [cId, c] of this.clients.entries()) {
          if (cId !== clientId) {
            this.handleGetProducers(c.ws);
          }
        }
      }, 1000);
    } catch (error) {
      console.error("创建生产者失败:", error);
    }
  }

  // 广播新生产者信息给其他客户端
  private broadcastNewProducer(sourceClientId: string, producer: Producer) {
    console.log(
      `广播新生产者 ${producer.id} (${producer.kind}) 从客户端 ${sourceClientId}`
    );

    for (const [clientId, client] of this.clients.entries()) {
      if (clientId !== sourceClientId) {
        console.log(`向客户端 ${clientId} 发送新生产者通知`);

        this.sendMessage(client.ws, {
          type: SignalType.NewProducer,
          data: {
            producerId: producer.id,
            producerClientId: sourceClientId,
            kind: producer.kind,
          },
        });
      }
    }
  }

  // 处理获取所有生产者列表的请求
  private async handleGetProducers(ws: WebSocket) {
    const clientId = this.getClientIdByWs(ws);
    if (!clientId) {
      console.error("无法找到客户端ID");
      return;
    }

    const producersList: any[] = [];

    // 调试信息：输出所有客户端及其生产者信息
    console.log(`当前系统中的客户端数量: ${this.clients.size}`);
    for (const [cId, client] of this.clients.entries()) {
      console.log(`客户端 ${cId} 的生产者数量: ${client.producers.size}`);

      // 排除自己的生产者
      for (const [pId, producer] of client.producers.entries()) {
        if (cId === clientId) {
          continue;
        }
        producersList.push({
          producerId: pId,
          producerClientId: cId,
          kind: producer.kind,
        });
      }
    }

    this.sendMessage(ws, {
      type: SignalType.ProducersList,
      data: { producers: producersList },
    });

    console.log(
      `向客户端 ${clientId} 发送了生产者列表，数量: ${producersList.length}，详情: ${JSON.stringify(producersList)}`
    );
  }

  // 处理订阅请求
  private async handleSubscribe(ws: WebSocket, msg: any) {
    const clientId = this.getClientIdByWs(ws);
    if (!clientId) return;

    const client = this.clients.get(clientId);
    if (!client) return;

    const { producerId, transportId } = msg.data || {};
    if (!producerId || !transportId) return;

    // 查找生产者和生产者客户端
    let producer: Producer | undefined;
    let producerClientId: string | undefined;

    for (const [cId, c] of this.clients.entries()) {
      if (c.producers.has(producerId)) {
        producer = c.producers.get(producerId);
        producerClientId = cId;
        break;
      }
    }

    if (!producer) {
      console.error(`找不到生产者 ${producerId}`);
      return;
    }

    const transport = client.transports.get(transportId);
    if (!transport) {
      console.error(`找不到传输 ${transportId}`);
      return;
    }

    try {
      console.log(
        `客户端 ${clientId} 正在订阅生产者 ${producerId} (${producer.kind})`
      );

      const consumer = await transport.consume({
        producerId,
        rtpCapabilities: this.router.rtpCapabilities,
        paused: false, // 直接开始接收媒体
      });

      client.consumers.set(consumer.id, consumer);

      consumer.on("transportclose", () => {
        console.log(`消费者 ${consumer.id} 关闭，因为传输关闭`);
        consumer.close();
        client.consumers.delete(consumer.id);
      });

      consumer.on("producerclose", () => {
        console.log(`消费者 ${consumer.id} 关闭，因为生产者关闭`);
        consumer.close();
        client.consumers.delete(consumer.id);

        this.sendMessage(client.ws, {
          type: SignalType.ProducerClosed,
          data: { consumerId: consumer.id, producerId },
        });
      });

      this.sendMessage(ws, {
        type: SignalType.Subscribed,
        data: {
          id: consumer.id,
          producerId,
          kind: consumer.kind,
          rtpParameters: consumer.rtpParameters,
          producerClientId,
        },
      });

      console.log(
        `客户端 ${clientId} 订阅了来自客户端 ${producerClientId} 的 ${consumer.kind} 流`
      );
    } catch (error) {
      console.error("订阅失败:", error);
    }
  }

  // 处理连接关闭
  private handleConnectionClosed(ws: WebSocket) {
    const clientId = this.getClientIdByWs(ws);
    if (!clientId) return;

    const client = this.clients.get(clientId);
    if (!client) return;

    // 清除心跳超时计时器
    if (client.heartbeatTimeout) {
      clearTimeout(client.heartbeatTimeout);
    }

    // 关闭所有传输
    for (const transport of client.transports.values()) {
      transport.close();
    }

    this.clients.delete(clientId);
    console.log(`客户端 ${clientId} 已断开连接`);
  }

  // 启动定期心跳检查
  private startHeartbeatCheck() {
    setInterval(() => {
      const now = Date.now();

      // 检查所有客户端的心跳状态
      for (const [clientId, client] of this.clients.entries()) {
        // 如果超过心跳超时时间，断开连接
        if (now - client.lastHeartbeat > this.heartbeatTimeout) {
          console.log(`客户端 ${clientId} 心跳超时，断开连接`);
          this.handleConnectionClosed(client.ws);
        }
      }
    }, this.heartbeatInterval);
  }

  // 根据 WebSocket 获取客户端 ID
  private getClientIdByWs(ws: WebSocket): string | null {
    for (const [clientId, client] of this.clients.entries()) {
      if (client.ws === ws) {
        return clientId;
      }
    }
    return null;
  }
}

export default SfuServer;
