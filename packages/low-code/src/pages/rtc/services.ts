import {
  generateShortId,
  getDeviceId,
  getWebsocketData,
  safeParseJSON,
  safeStringifyJSON,
} from '../../utils/common';
import { WsMsgType } from '../../constants';
import { IRTCPeerConnection } from '../../utils/im';

const candidates: any[] = [];

const iceConfig: RTCConfiguration = {
  iceServers: [
    {
      urls: 'stun:stun.l.google.com:19302',
    },
    {
      urls: 'turn:ilowent.com:3478',
      username: 'ilowent',
      credential: 'SpritBabe@123456',
    },
  ],
};

/**
 *
 * @param port
 * @returns {{ p: Promise, ws: WebSocket }} result
 */
export const createWS = (
  port: number = 4000,
): {
  p: Promise<WebSocket>;
  ws: WebSocket;
  send: (msg: any) => Promise<any>;
  sessionId: string;
} => {
  const result: any = {};
  let reconnectHandler: any = 0;
  function _create() {
    return new Promise((resolve, reject) => {
      const url =
        process.env.NODE_ENV === 'development'
          ? `ws://${window.location.hostname}:${port}`
          : `wss://${window.location.hostname}/ws`;
      const ws = new WebSocket(url);
      result.ws = ws;
      result.sessionId = generateShortId('ws-session');

      const originalSend = ws.send;
      ws.send = (data) => {
        if (typeof data === 'string') {
          const _data = safeParseJSON(data);
          _data.deviceId = getDeviceId();
          _data.sessionId = result.sessionId;
          data = safeStringifyJSON(_data);
        }
        originalSend.apply(ws, [data]);
      };

      const abortController = new AbortController();
      let heartbeat;
      let id = 0;
      ws.addEventListener(
        'open',
        (e) => {
          resolve(ws);
          heartbeat = setInterval(() => {
            ws.send(JSON.stringify({ type: 'heartbeat', id: id++ }));
          }, 30000);
          clearTimeout(reconnectHandler);
        },
        {
          signal: abortController.signal,
        },
      );

      ws.addEventListener(
        'error',
        (e) => {
          reject(e);
          console.error('ws error', e);
          clearTimeout(reconnectHandler);
        },
        {
          signal: abortController.signal,
        },
      );

      ws.addEventListener(
        'close',
        (e) => {
          clearTimeout(reconnectHandler);
          clearInterval(heartbeat);
          if (e.code === 1000) {
            return;
          }
          console.log('websocket意外关闭，3秒后重连', e);
          reconnectHandler = setTimeout(() => {
            _create();
          }, 3000);
          abortController.abort();
        },
        {
          signal: abortController.signal,
        },
      );
    });
  }

  const p = _create();

  result.p = p;

  result.send = (msg, timeout = 3000) => {
    const randomId = generateShortId('rtc');
    result.ws.send(JSON.stringify({ ...msg, id: randomId }));

    return new Promise((resolve, reject) => {
      const ctl = new AbortController();
      const timer = setTimeout(() => {
        ctl.abort();
        reject(new Error(`websocket message timeout ${randomId}`));
      }, timeout);
      (result.ws as WebSocket).addEventListener(
        'message',
        async (event) => {
          const data = await getWebsocketData(event.data);
          if (data.id === randomId) {
            clearTimeout(timer);
            ctl.abort();
            if (data.type === WsMsgType.ACK) {
              resolve(data);
            }
            if (data.type === WsMsgType.ERROR) {
              reject(data);
            }
          }
        },
        {
          signal: ctl.signal,
        },
      );
    });
  };

  return result;
};

export const createCaller = async (localStream, socket, roomId: string) => {
  const peerConnection = new IRTCPeerConnection(iceConfig);

  // 添加本地流
  localStream.getTracks().forEach((track) => {
    peerConnection.addTrack(track, localStream);
  });

  // 生成 Offer 并发送给对端
  const offer = await peerConnection.createOffer();
  await peerConnection.setLocalDescription(offer);

  // 轮询发送offer，直到 local 收到 answer
  let offerTimer: any;
  function sendOffer() {
    console.log('[local] send offer', offer);
    socket.send(
      JSON.stringify({
        type: WsMsgType.OFFER,
        offer,
        source: 'caller',
        room: roomId,
      }),
    );

    offerTimer = setTimeout(() => {
      sendOffer();
    }, 5000);
  }
  sendOffer();

  // 监听 ICE 候选
  peerConnection.onicecandidate = (event) => {
    if (event.candidate) {
      socket.send(
        JSON.stringify({
          type: WsMsgType.ICE,
          candidate: event.candidate,
          source: 'caller',
          room: roomId,
        }),
      );
      candidates.push(event.candidate);
      // console.log('new candidate (caller)', event.candidate);
    } else {
      console.log('[local] ICE gathering complete');
    }
  };

  const abortController = peerConnection._abortCtl;

  peerConnection.addEventListener(
    'iceconnectionstatechange',
    (e) => {
      if (peerConnection.iceConnectionState === 'failed') {
        console.log('[local] 重新启动ice');
        peerConnection.restartIce();
      }
    },
    {
      signal: abortController.signal,
    },
  );

  peerConnection.addEventListener(
    'connectionstatechange',
    (e) => {
      console.log(
        '[local] pc connection state change',
        peerConnection.connectionState,
      );
      if (peerConnection.connectionState === 'disconnected') {
        clearTimeout(offerTimer);
      }
    },
    {
      signal: abortController.signal,
    },
  );

  // 接收 Answer
  socket.addEventListener(
    'message',
    async (event) => {
      let data = event.data;
      if (data instanceof Blob) {
        data = JSON.parse(await data.text());
      } else {
        data = JSON.parse(event.data);
      }
      if (data.source === 'caller') {
        return;
      }
      if (data.type === 'answer') {
        clearTimeout(offerTimer);
        console.log('[local] receive answer', data.answer);
        await peerConnection.setRemoteDescription(data.answer);
        candidates.forEach((candidate) => {
          socket.send(
            JSON.stringify({
              type: 'ice',
              room: roomId,
              source: 'caller',
              candidate,
            }),
          );
        });
      }
      if (data.type === WsMsgType.ICE) {
        console.log('[local] receive candidate', data.candidate);
        peerConnection.addIceCandidate(data.candidate);
      }
    },
    {
      signal: abortController.signal,
    },
  );

  return peerConnection;
};

export const createCallee = async (
  video: HTMLMediaElement,
  socket,
  roomId: string,
) => {
  const peerConnection = new IRTCPeerConnection(iceConfig);
  peerConnection.onicecandidate = (event) => {
    if (event.candidate) {
      socket.send(
        JSON.stringify({
          type: WsMsgType.ICE,
          candidate: event.candidate,
          source: 'callee',
          room: roomId,
        }),
      );
      candidates.push(event.candidate);
    } else {
      console.log('[remote] ICE gathering complete');
    }
  };

  const abortController = peerConnection._abortCtl;

  peerConnection.addEventListener(
    'iceconnectionstatechange',
    (e) => {
      if (peerConnection.iceConnectionState === 'failed') {
        console.log('[remote] 重新启动ice');
        peerConnection.restartIce();
      }
    },
    {
      signal: abortController.signal,
    },
  );

  peerConnection.onconnectionstatechange = (e) => {
    console.log(
      '[remote] pc connection state change',
      peerConnection.connectionState,
    );
  };

  peerConnection.addEventListener(
    'signalingstatechange',
    () => {
      if (peerConnection.signalingState === 'closed') {
        abortController.abort();
      }
    },
    {
      signal: abortController.signal,
    },
  );

  // 接收 Offer 并生成 Answer
  socket.addEventListener(
    'message',
    async (event) => {
      let data = event.data;
      if (data instanceof Blob) {
        data = JSON.parse(await data.text());
      } else {
        data = JSON.parse(event.data);
      }
      if (data.source === 'callee') {
        return;
      }
      if (data.type === WsMsgType.OFFER) {
        console.log('[remote] receive offer', data.offer);
        await peerConnection.setRemoteDescription(data.offer);
        const answer = await peerConnection.createAnswer();
        await peerConnection.setLocalDescription(answer);
        console.log('[remote] send answer', answer);
        socket.send(
          JSON.stringify({
            type: WsMsgType.ANSWER,
            answer,
            source: 'callee',
            room: roomId,
          }),
        );
        candidates.forEach((candidate) => {
          socket.send(
            JSON.stringify({
              type: 'ice',
              room: roomId,
              source: 'callee',
              candidate,
            }),
          );
        });
      } else if (data.type === WsMsgType.ICE) {
        console.log('[remote] receive candidate', data.candidate);
        peerConnection.addIceCandidate(data.candidate);
      }
    },
    {
      signal: abortController.signal,
    },
  );

  peerConnection.ontrack = (event) => {
    video.srcObject = event.streams[0];
    video.autoplay = true;
    video.oncanplay = () => {
      video.play();
    };
  };

  return peerConnection;
};

window.addEventListener('error', (err) => {
  console.error(err);
});
