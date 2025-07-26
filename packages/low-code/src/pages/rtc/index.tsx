import {
  Box,
  Button,
  Divider,
  Grid2,
  ListItem,
  ListItemButton,
  ListItemText,
  TextField,
  Typography,
} from '@mui/material';
import React from 'react';
import Player from './player';
import { useRef } from 'react';
import { useEffect } from 'react';
import { getMediaStream, releasePeerConnection } from '../../utils/im';
import { useState } from 'react';
import { createCallee, createCaller, createWS } from './services';
import { useCallback } from 'react';
import { WsMsgType } from '../../constants';
import VirtualizedList from '../../components/VirtualizedList';
import { getWebsocketData } from '../../utils/common';
import { ListChildComponentProps } from 'react-window';
import { useMemo } from 'react';
import { Person } from '@mui/icons-material';
import { informWarning } from '../../utils/inform';
import IRtcClientFactory, { IRtcClient } from './RTCClient';

const RtcV2 = () => {
  const flagRef = useRef(false);
  const clientRef = useRef<IRtcClient | undefined>(null);
  const [target, setTarget] = useState('');
  const [targets, setTargets] = useState<string[]>([]);
  const playerRef = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (!flagRef.current) {
      (async () => {
        flagRef.current = true;
        const client = await IRtcClientFactory.create({
          communicationType: 'websocket',
          url: 'ws://localhost:4001',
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
          getVideoElement: (targetId) => {
            return document.getElementById(targetId) as HTMLVideoElement;
          },
          getSelfPlayer: () => {
            return playerRef.current!;
          },
          addVideoElement: (targetId) => {
            if (targets.includes(targetId)) {
              return document.getElementById(targetId) as HTMLVideoElement;
            }
            setTargets((exists) => [...exists, targetId]);
            return new Promise((resolve) => {
              setTimeout(() => {
                resolve(document.getElementById(targetId) as HTMLVideoElement);
              }, 100);
            });
          },
        });

        return client;
      })().then((client) => {
        clientRef.current = client;
        console.log(clientRef.current?.id);
      });
    }

    return () => {
      console.log('stop');
      clientRef.current?.stop();
    };
  }, []);

  const containerRef = useRef(null);

  return (
    <div ref={containerRef}>
      <TextField value={target} onChange={(e) => setTarget(e.target.value)} />
      <Button
        onClick={() => {
          clientRef.current?.establish(target);
          if (targets.includes(target)) {
            informWarning('already connected with target');
            return;
          }
          setTargets([...targets, target]);
          setTarget('');
        }}
      >
        connect
      </Button>
      <Grid2>
        <Box>
          <video width={100} height={80} ref={playerRef} />
        </Box>
        {targets.map((targetId) => {
          return (
            <Box key={targetId}>
              <video width={100} height={80} id={targetId} />
            </Box>
          );
        })}
      </Grid2>
    </div>
  );
};

const renderListItem = (props: ListChildComponentProps) => {
  const { index, data } = props;
  const item = data[index];
  const isActived = item.roomId === item.inRoom;
  return (
    <ListItem
      key={item.roomId}
      disablePadding
      sx={{
        '& .MuiListItemSecondaryAction-root': {
          pointerEvents: 'none',
        },
        bgcolor: isActived ? 'var(--list-item-actived-0)' : 'transparent',
      }}
      secondaryAction={
        <Box
          display={'flex'}
          alignItems={'center'}
          sx={{ pointerEvents: 'none' }}
        >
          <Person fontSize="small" sx={{ pointerEvents: 'none' }} />
          <Typography fontSize={12} sx={{ pr: 1 }}>
            {item.member.length}
          </Typography>
          <Box
            borderRadius={'50%'}
            sx={{
              width: 5,
              height: 5,
            }}
            bgcolor={item.member.length > 1 ? 'var(--success-0)' : 'gray'}
          />
        </Box>
      }
    >
      <ListItemButton sx={{ p: '1px 2px' }} onClick={item.onClick}>
        <ListItemText>{item.roomId}</ListItemText>
      </ListItemButton>
    </ListItem>
  );
};

const Rtc = () => {
  const streamRef = useRef<MediaStream>(null);
  const wsResRef = useRef<ReturnType<typeof createWS>>(null);
  const playerRef = useRef<any>(null);
  const remotePlayerRef = useRef<any>(null);
  const [room, setRoom] = useState('');
  const [roomList, setRoomList] = useState<any[]>([]);
  const localPeerConnectioRef = useRef<IRTCPeerConnection>(null);
  const remotePeerConnectioRef = useRef<IRTCPeerConnection>(null);
  const [running, setRunning] = useState(false);
  const isPcActivedRef = useRef(false);
  const [inRoom, setInRoom] = useState('');

  useEffect(() => {
    if (Object.hasOwn(window, '_PC')) {
      return;
    }
    Object.defineProperty(window, '_PC', {
      get() {
        return {
          localPc: localPeerConnectioRef.current,
          remotePc: remotePeerConnectioRef.current,
        };
      },
    });
  }, []);

  const onLocalPcConnectStateChange = useCallback(async () => {
    if (localPeerConnectioRef.current?.connectionState === 'disconnected') {
      console.log('localPc connection disconnect, reconnecting...');
      releasePeerConnection(localPeerConnectioRef.current);
      localPeerConnectioRef.current = await createCaller(
        streamRef.current,
        wsResRef.current?.ws,
        room,
      );
      localPeerConnectioRef.current.addEventListener(
        'connectionstatechange',
        onLocalPcConnectStateChange,
        { signal: localPeerConnectioRef.current._abortCtl.signal },
      );
    }
  }, [room]);

  const onRemotePcConnectStateChange = useCallback(async () => {
    if (remotePeerConnectioRef.current?.connectionState === 'disconnected') {
      console.log('localPc connection disconnect, reconnecting...');
      releasePeerConnection(remotePeerConnectioRef.current);
      remotePeerConnectioRef.current = await createCaller(
        streamRef.current,
        wsResRef.current?.ws,
        room,
      );
      remotePeerConnectioRef.current.addEventListener(
        'connectionstatechange',
        onRemotePcConnectStateChange,
        { signal: remotePeerConnectioRef.current._abortCtl.signal },
      );
    }
  }, [room]);

  const start = useCallback(() => {
    if (!room) {
      console.log('没有指定房间');
      return;
    }
    const roomInfo = roomList.find((r) => r.roomId === room);
    if (roomInfo) {
      if (
        roomInfo.member?.find(
          (r) => r.sessionId === wsResRef.current?.sessionId,
        )
      ) {
        informWarning('已在当前房间');
        return;
      }
      if (roomInfo.member?.length >= 2) {
        informWarning('当前房间已满');
        return;
      }
    }
    getMediaStream().then(async (_stream) => {
      if (_stream) {
        streamRef.current = _stream;
        setRunning(true);
        playerRef.current.play();
        const res = await wsResRef.current?.send({
          type: WsMsgType.ENTER_ROOM,
          room,
        });
        setInRoom(room);
        // 已经有人，需要直接开始建立p2p通信
        if (res.payload?.member?.length > 1) {
          console.log('begin connecting via peerConnnection');
          isPcActivedRef.current = true;
          [localPeerConnectioRef.current, remotePeerConnectioRef.current] =
            await Promise.all([
              createCaller(_stream, wsResRef.current?.ws, res.payload.roomId),
              createCallee(
                remotePlayerRef.current.raw(),
                wsResRef.current?.ws,
                res.payload.roomId,
              ),
            ]);
          localPeerConnectioRef.current.addEventListener(
            'connectionstatechange',
            onLocalPcConnectStateChange,
            {
              signal: localPeerConnectioRef.current._abortCtl.signal,
            },
          );
          remotePeerConnectioRef.current.addEventListener(
            'connectionstatechange',
            onRemotePcConnectStateChange,
            {
              signal: remotePeerConnectioRef.current._abortCtl.signal,
            },
          );
        }
      }
    });
  }, [
    room,
    roomList,
    onLocalPcConnectStateChange,
    onRemotePcConnectStateChange,
  ]);
  const startRef = useRef(start);
  startRef.current = start;

  const stop = useCallback(() => {
    const _room = room;
    setRunning(false);
    setRoom('');
    if (localPeerConnectioRef.current) {
      releasePeerConnection(localPeerConnectioRef.current, true);
    }
    if (remotePeerConnectioRef.current) {
      releasePeerConnection(remotePeerConnectioRef.current, true);
    }
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    localPeerConnectioRef.current = null;
    remotePeerConnectioRef.current = null;
    playerRef.current.raw().srcObject = null;
    remotePlayerRef.current.raw().srcObject = null;
    console.log('leave room');
    wsResRef.current
      ?.send({ type: WsMsgType.LEAVE_ROOM, room: _room })
      .then(() => {
        setInRoom('');
      });
    isPcActivedRef.current = false;
  }, [room]);
  const stopRef = useRef(stop);
  stopRef.current = stop;

  useEffect(() => {
    wsResRef.current = createWS();
    const cache = wsResRef.current;
    const ctl = new AbortController();
    wsResRef.current.ws.addEventListener(
      'message',
      async (e) => {
        const data = await getWebsocketData(e.data);
        if (data.type === WsMsgType.SYNC_ROOM) {
          setRoomList(data.payload);
        }
      },
      {
        signal: ctl.signal,
      },
    );
    return () => {
      ctl.abort();
      if (cache) {
        cache.p.then(() => {
          cache.ws.close(1000);
        });
      }
    };
  }, []);

  useEffect(() => {
    if (!room) {
      console.log('没有指定房间id');
      return;
    }
    const roomInfo = roomList.find((item) => item.roomId === room);
    if (!roomInfo) {
      console.log('没有对应房间信息');
      return;
    }
    if (
      !roomInfo.member?.find(
        (member) => member.sessionId === wsResRef.current?.sessionId,
      )
    ) {
      // 不在当前房间
      console.log('不在当前房间');
      return;
    }
    // 成员数大于0，且目前没有发起视频
    if (roomInfo.member.length > 1) {
      if (isPcActivedRef.current) {
        console.log('连接已创建');
        return;
      }
      isPcActivedRef.current = true;
      console.log('create new pc');
      createCaller(streamRef.current, wsResRef.current?.ws, room).then(
        (peer) => {
          if (localPeerConnectioRef.current) {
            releasePeerConnection(localPeerConnectioRef.current);
          }
          localPeerConnectioRef.current = peer;
          localPeerConnectioRef.current.addEventListener(
            'connectionstatechange',
            onLocalPcConnectStateChange,
            {
              signal: localPeerConnectioRef.current._abortCtl.signal,
            },
          );
        },
      );
      createCallee(
        remotePlayerRef.current.raw(),
        wsResRef.current?.ws,
        room,
      ).then((peer) => {
        if (remotePeerConnectioRef.current) {
          releasePeerConnection(remotePeerConnectioRef.current);
        }
        remotePeerConnectioRef.current = peer;
        remotePeerConnectioRef.current.addEventListener(
          'connectionstatechange',
          onRemotePcConnectStateChange,
          {
            signal: remotePeerConnectioRef.current._abortCtl.signal,
          },
        );
      });
    } else {
      // 成员数小于1，关闭p2p
      isPcActivedRef.current = false;
      if (localPeerConnectioRef.current) {
        console.log('close localPc for member <= 1');
        releasePeerConnection(localPeerConnectioRef.current);
      }
      if (remotePeerConnectioRef.current) {
        console.log('close remotePc for member <= 1');
        releasePeerConnection(remotePeerConnectioRef.current);
      }
      localPeerConnectioRef.current = null;
      remotePeerConnectioRef.current = null;
    }
  }, [
    roomList,
    room,
    onLocalPcConnectStateChange,
    onRemotePcConnectStateChange,
  ]);

  const checkRoom = useCallback(
    (roomId: string) => {
      const roomInfo = roomList.find((r) => r.roomId === roomId);
      if (!roomInfo) {
        return;
      }
      const { member = [] } = roomInfo;
      if (member.find((m) => m.sessionId === wsResRef.current?.sessionId)) {
        return '已在房间中';
      }
      if (member.length > 1) {
        return '房间已满';
      }
      return;
    },
    [roomList, room],
  );
  const checkRoomRef = useRef(checkRoom);
  checkRoomRef.current = checkRoom;

  const roomListWithCb = useMemo(() => {
    return roomList.map((_room) => {
      const roomId = _room.roomId;
      return {
        ..._room,
        inRoom,
        onClick: () => {
          const checkRes = checkRoomRef.current(roomId);
          if (checkRes) {
            informWarning(checkRes);
            return;
          }
          if (isPcActivedRef.current || inRoom) {
            stopRef.current();
          }
          setRoom(roomId);
          setTimeout(() => {
            startRef.current();
          });
        },
      };
    });
  }, [roomList, room, checkRoom, inRoom]);

  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: '200px 1fr 1fr',
        gridTemplateRows: '500px',
        columnGap: 5,
        rowGap: 5,
      }}
    >
      <Box>
        <Typography sx={{ fontSize: 12 }}>房间</Typography>
        <Divider />
        <VirtualizedList data={[...roomListWithCb]} render={renderListItem} />
      </Box>
      <Box sx={{ position: 'relative' }}>
        <Player srcObject={streamRef.current} ref={playerRef} />
        {!running && (
          <Box
            sx={{
              position: 'absolute',
              left: '50%',
              top: '50%',
              transform: 'translateX(-50%) translateY(-50%)',
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            <form
              onSubmit={(e) => {
                e.preventDefault();
                start();
              }}
            >
              <>
                <Box sx={{ pb: 1 }}>
                  <TextField
                    value={room}
                    onChange={(e) => setRoom(e.target.value)}
                    size="small"
                    label="房间号"
                    name="room"
                    required
                  />
                </Box>
                <Box display={'flex'} justifyContent={'center'}>
                  <Button
                    disabled={!room}
                    size="small"
                    variant="contained"
                    type="submit"
                  >
                    视频连线
                  </Button>
                </Box>
              </>
            </form>
          </Box>
        )}
        {running && (
          <Box
            sx={{
              position: 'absolute',
              left: 0,
              bottom: 0,
              width: '100%',
              p: 2,
            }}
          >
            <Button onClick={stop} variant="contained" size="small">
              退出聊天
            </Button>
          </Box>
        )}
      </Box>
      <Box>
        <Player ref={remotePlayerRef} />
      </Box>
    </Box>
  );
};

export default RtcV2;
