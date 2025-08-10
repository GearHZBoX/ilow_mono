import WebSocket from "ws";
import { WsMsgType } from "../constant";
import SfuServer from "./sfuServer";

interface RoomClient {
  deviceId: string;
  uid: string;
  sessionId: string;
  websocket: WebSocket;
}

interface RoomInfo {
  roomId: string;
  roomName: string;
  host: RoomClient;
  clients: RoomClient[];
}

// 导出SFU服务器实例
export let sfuServer: SfuServer | null = null;

export function initRtcServer(port: number = 4000) {
  const wss = new WebSocket.Server({ port });
  const roomInfos: Record<string, RoomInfo> = {};
  const removeClient = (room: string, websocket: WebSocket) => {
    const roomInfo = roomInfos[room];
    if (!roomInfo) {
      return;
    }
    const clientIdx = roomInfo.clients.findIndex(
      (item) => item.websocket === websocket
    );
    if (clientIdx >= 0) {
      roomInfo.clients.splice(clientIdx, 1);
    }
    return roomInfo;
  };
  const getRoomList = () => {
    const roomList = Object.values(roomInfos).map((r) => ({
      roomId: r.roomId,
      roomName: r.roomName,
      host: {
        deviceId: r.host.deviceId,
        uid: r.host.uid,
      },
      member: r.clients.map((client) => {
        const c: any = { ...client };
        delete c.websocket;
        return c;
      }),
    }));
    return roomList;
  };
  const syncRoomList = () => {
    wss.clients.forEach((ws) => {
      ws.send(
        JSON.stringify({ type: WsMsgType.SYNC_ROOM, payload: getRoomList() })
      );
    });
  };
  wss.on("connection", (ws, req) => {
    ws.send(
      JSON.stringify({ type: WsMsgType.SYNC_ROOM, payload: getRoomList() })
    );

    ws.on("message", (message) => {
      try {
        const msg = JSON.parse(message.toString());
        if (msg.type === "heartbeat") {
          ws.send(JSON.stringify({ type: WsMsgType.ACK, id: msg.id }));
          return;
        }
        if (msg.type === WsMsgType.ENTER_ROOM) {
          const { room } = msg;
          let isCreate = false;
          let roomInfo = roomInfos[room];
          const client: RoomClient = {
            deviceId: msg.deviceId,
            uid: "",
            websocket: ws,
            sessionId: msg.sessionId,
          };
          if (!roomInfo) {
            isCreate = true;
            roomInfo = {
              roomId: room,
              roomName: "default",
              host: client,
              clients: [client],
            };
          }
          if (!isCreate) {
            if (
              !roomInfo.clients.find(
                (exist) => exist.websocket === client.websocket
              )
            ) {
              roomInfo.clients.push(client);
            }
          }
          roomInfos[room] = roomInfo;
          Object.assign(ws, { _roomId: room });
          ws.send(
            JSON.stringify({
              type: WsMsgType.ACK,
              id: msg.id,
              payload: {
                member: roomInfo.clients.map((client) => {
                  const c: any = { ...client };
                  delete c.websocket;
                  return c;
                }),
                roomId: room,
              },
            })
          );
          process.nextTick(() => syncRoomList());
          return;
        }
        if (msg.type === WsMsgType.LEAVE_ROOM) {
          const { room } = msg;
          const roomInfo = roomInfos[room];
          if (!roomInfo) {
            ws.send(
              JSON.stringify({
                type: WsMsgType.ERROR,
                id: msg.id,
                msg: `no room: ${room}`,
              })
            );
            return;
          }
          removeClient(room, ws);
          if (roomInfo.clients.length <= 0) {
            delete roomInfos[room];
          }
          ws.send(JSON.stringify({ type: WsMsgType.ACK, id: msg.id }));
          process.nextTick(() => syncRoomList());
          return;
        }
        if (
          [WsMsgType.OFFER, WsMsgType.ANSWER, WsMsgType.ICE].includes(msg.type)
        ) {
          const { room } = msg;
          const roomInfo = roomInfos[room];
          if (!roomInfo) {
            ws.send(
              JSON.stringify({
                type: WsMsgType.ERROR,
                id: msg.id,
                msg: `no room: ${room}`,
              })
            );
            return;
          }
          roomInfo.clients.forEach((client) => {
            if (client.websocket === ws) {
              return;
            }
            client.websocket.send(JSON.stringify(msg));
          });
        }
      } catch (err) {
        console.error(err);
      }
    });

    ws.on("close", () => {
      // @ts-ignore
      const roomId = ws._roomId;
      if (!roomId) {
        return;
      }
      const roomInfo = roomInfos[roomId];
      if (!roomInfo) {
        return;
      }
      removeClient(roomId, ws);
      if (roomInfo.clients.length <= 0) {
        console.log("room", roomId, "is empty, releasing...");
        delete roomInfos[roomId];
      }
      syncRoomList();
    });

    ws.on("error", (err) => {
      console.log("websocket err", err);
    });
  });

  wss.on("listening", (e) => {
    console.log("wss listening on", port);
  });

  wss.on("close", () => {});

  return wss;
}

// 初始化SFU服务器
export function initSfuServer(port: number = 4002) {
  try {
    sfuServer = new SfuServer(port);
    console.log(`SFU服务器已在端口 ${port} 上启动`);
    return sfuServer;
  } catch (error) {
    console.error("初始化SFU服务器失败:", error);
    return null;
  }
}
