import ee from 'event-emitter';

/**
 * WebRTC 信令类型枚举
 */
export enum SignalType {
  Candidate = 'candidate',
  Register = 'register',
  Unregister = 'unregister',
  Establish = 'establish',
  Establishing = 'establishing',
  Response = 'response',
  SyncRoom = 'sync_room',
  Heartbeat = 'heartbeat',
  GetClients = 'getClients',
  ClientsList = 'clientsList',
  Close = 'close',
}

/**
 * 通用返回接口
 */
export interface IReturn<T = any> {
  success: boolean;
  data?: T;
  error?: string;
}

/**
 * WebSocket 消息数据接口
 */
export interface IData<T = any> {
  target?: string;
  source?: string;
  payload?: T;
}

/**
 * WebSocket 消息接口
 */
export interface IWsMessage<T = IData> {
  signal: SignalType;
  single?: boolean;
  mid?: string;
  data?: T;
}

/**
 * 已验证的 WebSocket 消息类型
 */
export type VerifiedIWsMessage = IWsMessage<Required<IData>>;

/**
 * 可能是 Promise 的类型
 */
export type PromiseMaybe<T> = T | Promise<T>;

/**
 * 客户端事件类型
 */
export type ClientEventType =
  | 'stop'
  | 'clientsList'
  | 'connectionStateChange'
  | 'closeRemote';

/**
 * 通信类型枚举
 */
export enum CommunicationType {
  websocket = 'websocket',
  custom = 'custom',
}

/**
 * 工厂基础选项接口
 */
export interface BaseFactoryOptions {
  iceServers: RTCIceServer[];
  getVideoElement: (target: string) => HTMLVideoElement;
  addVideoElement: (
    target: string,
  ) => HTMLVideoElement | Promise<HTMLVideoElement>;
  getSelfPlayer: () => HTMLVideoElement;
}

/**
 * WebSocket 工厂选项接口
 */
export interface WsFactoryOptions extends BaseFactoryOptions {
  communicationType: keyof typeof CommunicationType;
  ws?: WebSocket;
  url?: string;
}

/**
 * 自定义工厂选项接口
 */
export interface CustomFactoryOptions extends BaseFactoryOptions {
  communicationType: CommunicationType.custom;
}

/**
 * 工厂选项类型
 */
export type FactoryOptions = WsFactoryOptions | CustomFactoryOptions;

/**
 * RTC 连接接口
 */
export interface IRtcConnectionInterface {
  pc: RTCPeerConnection;
  localStream: MediaStream;
  iceServers: RTCIceServer[];
  target: string;
  isInitiator: boolean;
  candidates: RTCIceCandidate[];
  candidatesPromise: Promise<void>;
  emitter: ee.Emitter;
  offer?: RTCSessionDescriptionInit;
  answer?: RTCSessionDescriptionInit;

  bind(localStream: MediaStream): IRtcConnectionInterface;
  init(iceServers: RTCIceServer[]): void;
  initPeerConnection(): void;
  createOffer(): Promise<RTCSessionDescriptionInit>;
  createAnswer(): Promise<RTCSessionDescriptionInit>;
  receiveAnswer(
    answer: RTCSessionDescriptionInit,
    candidates: RTCIceCandidate[],
  ): Promise<void>;
  receiveOffer(
    offer: RTCSessionDescriptionInit,
    candidates: RTCIceCandidate[],
  ): Promise<RTCSessionDescriptionInit>;
}

/**
 * RTC 客户端接口
 */
export interface IRtcClientInterface {
  connections: any[];
  iceServers: RTCIceServer[];
  id: string;
  registerState: 'pending' | 'registered' | 'unregistered' | 'init';
  send: (message: IWsMessage) => Promise<IReturn | void>;
  localStream: MediaStream;
  getVideoElement: (target: string) => HTMLVideoElement;
  addVideoElement: (target: string) => PromiseMaybe<HTMLVideoElement>;
  emitter: ee.Emitter;

  handleMessage(message: VerifiedIWsMessage): void;
  stop(): void;
  generateMessageId(): string;
  establish(target: string, connection?: any): Promise<void>;
  handleEstablishMessage(message: VerifiedIWsMessage): Promise<void>;
  register(): Promise<void>;
  createConnection(localStream: MediaStream, target: string): Promise<any>;
  closeConnection(connection: any): void;
  on(event: ClientEventType, listener: ee.EventListener): void;
  off(event: ClientEventType, listener: ee.EventListener): void;
  once(event: ClientEventType, listener: ee.EventListener): void;
}

/**
 * 处理 WebSocket 响应的工具函数
 */
export async function preprocessWsResponse(data: any): Promise<any> {
  if (data instanceof Blob) {
    return JSON.parse(await data.text());
  }
  return JSON.parse(data);
}
