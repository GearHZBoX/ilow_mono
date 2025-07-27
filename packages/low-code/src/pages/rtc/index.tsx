import { Box, Button, Grid2, TextField } from '@mui/material';
import React, { useRef } from 'react';
import { useEffect } from 'react';
import { useState } from 'react';
import { informWarning } from '../../utils/inform';
import IRtcClientFactory, { IRtcClient } from './RTCClient';

const Rtc = () => {
  const flagRef = useRef(false);
  const clientRef = useRef<IRtcClient | undefined>(null);
  const [target, setTarget] = useState('');
  const [targets, setTargets] = useState<string[]>([]);
  const playerRef = useRef<HTMLVideoElement>(null);
  const [clientId, setClientId] = useState('');
  useEffect(() => {
    if (!flagRef.current) {
      (async () => {
        flagRef.current = true;
        const client = (await IRtcClientFactory.create({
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
        })) as IRtcClient;

        return client;
      })().then((client) => {
        clientRef.current = client;
        setClientId(client.id);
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
      <Grid2 container columns={3} spacing={2}>
        <Box>
          <video width={100} height={80} ref={playerRef} />
        </Box>
        {targets.map((targetId) => {
          return (
            <Box>
              <video width={100} height={80} id={targetId} />
            </Box>
          );
        })}
      </Grid2>
    </div>
  );
};
export default Rtc;
