import WebSocket from "ws";

enum SignalType {
  Offer = "offer",
  Answer = "answer",
  Candidate = "candidate",
  Message = "message",
  Register = "register",
  Unregister = "unregister",
  Establish = "establish",
  Establishing = "establishing",
  Response = "response",
  Heartbeat = "heartbeat",
  GetClients = "getClients",
  ClientsList = "clientsList",
  Close = "close",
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
  mid: string;
  signal: SignalType;
  data: T;
}

interface IClient {
  id: string;
  ws: WebSocket;
  roomId?: string;
}

interface IRoom {
  id: string;
  title: string;
  clients: IClient[];
}

export class SignalServer {
  private wss: WebSocket.Server;
  private clients: Record<string, IClient> = {};
  private rooms: Record<string, IRoom> = {};

  constructor({ port }: { port: number }) {
    this.wss = new WebSocket.Server({ port });
    const monitor = setInterval(() => {
      // console.log("active clients", Object.keys(this.clients).join(" "));
    }, 3000);
    this.wss.on("listening", () => {
      console.log("SignalServer listening on port", port);
    });
    this.wss.on("error", (error) => {
      console.error("SignalServer error", error);
    });
    this.wss.on("connection", (ws) => {
      ws.on("message", (message) => this.onMessage(ws, message.toString()));
    });
  }

  private onMessage(ws: WebSocket, message: string) {
    const msg = JSON.parse(message) as IWsMessage;
    console.log("============ receive message ============", msg);
    const { signal, data } = msg;
    switch (signal) {
      case SignalType.Register:
        this.handleRegister(ws, msg);
        break;
      case SignalType.Unregister:
        this.handleUnregister(msg);
        break;
      case SignalType.Heartbeat:
        this.handleHeartbeat(msg);
        break;
      case SignalType.GetClients:
        this.handleGetClients(ws, msg);
        break;
      case SignalType.Establish:
      case SignalType.Message:
      case SignalType.Close:
        this.relayMessage(msg);
        break;
      default:
        console.log("unknown signal", signal);
        break;
    }
  }

  private handleGetClients(ws: WebSocket, msg: IWsMessage) {
    const { source } = msg.data;
    if (source) {
      const clientsList = Object.keys(this.clients).filter(
        (id) => id !== source
      );
      ws.send(
        JSON.stringify({
          mid: msg.mid,
          signal: SignalType.ClientsList,
          data: {
            clients: clientsList,
            target: "*",
          },
        })
      );
    }
  }

  private handleHeartbeat(msg: IWsMessage) {
    const { source } = msg.data;
    if (source) {
      this.clients[source]?.ws?.send(
        JSON.stringify({
          mid: msg.mid,
          signal: SignalType.Heartbeat,
          data: {
            source,
          },
        })
      );
    }
  }

  private handleRegister(ws: WebSocket, msg: IWsMessage) {
    const { source } = msg.data;
    if (source) {
      this.clients[source] = {
        id: source,
        ws,
      };

      ws.send(
        JSON.stringify({
          success: true,
        })
      );

      ws.on("close", () => {
        this.handleUnregister(msg);
      });
    }
  }

  private handleUnregister(msg: IWsMessage) {
    const { source } = msg.data;
    if (source) {
      delete this.clients[source];
    }
  }

  private handleEstablish(msg: IWsMessage) {
    const { target, source } = msg.data;
    const sourceMid = msg.mid;
    if (!target || !source) {
      return;
    }
    const sourceClient = this.clients[source];
    const targetClient = this.clients[target];
    if (!sourceClient || !targetClient) {
      return;
    }
    const targetMid = Math.random().toString(36).substring(2, 15);
    targetClient.ws.send(
      JSON.stringify({
        mid: targetMid,
        signal: SignalType.Establish,
        data: msg.data,
      })
    );
    targetClient.ws.addEventListener(
      "message",
      function cb(event) {
        const response = JSON.parse(event.data.toString()) as IWsMessage;
        if (response.mid !== targetMid) {
          return;
        }
        sourceClient.ws.send(
          JSON.stringify(
            {
              mid: sourceMid,
              signal: SignalType.Establish,
              data: {
                source,
                target,
              },
            },
            () => targetClient.ws.removeEventListener("message", cb)
          )
        );
      },
      { once: true }
    );
  }

  private relayMessage(msg: IWsMessage) {
    const { target, source, payload } = msg.data;
    if (!target || !source) {
      return;
    }
    const targetClient = this.clients[target];
    const sourceClient = this.clients[source];
    if (!targetClient || !sourceClient) {
      return;
    }
    // 透传消息给目标客户端
    targetClient.ws.send(JSON.stringify(msg));
    // 监听目标客户端的回传消息
    function cb(event: any) {
      let response: IWsMessage;
      try {
        response = JSON.parse(event.data.toString());
      } catch {
        return;
      }
      if (response.mid !== msg.mid) {
        return;
      }
      // 回传给源客户端
      sourceClient.ws.send(
        JSON.stringify({
          mid: msg.mid,
          success: true,
          signal: SignalType.Response,
          data: response.data,
        })
      );
      targetClient.ws.removeEventListener("message", cb);
    }
    targetClient.ws.addEventListener("message", cb);
  }
}

export default SignalServer;
