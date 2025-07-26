import { Box } from '@mui/material';
import React from 'react';
import { useImperativeHandle } from 'react';
import { useEffect } from 'react';
import { useRef } from 'react';
import { FC } from 'react';

interface IProps {
  src?: string;
  srcObject?: MediaStream | null;
  autoPlay?: boolean;
}

interface IRef {
  play: () => void;
  raw: () => HTMLVideoElement;
}

const Player = React.forwardRef<IRef, IProps>((props, ref) => {
  const { src, srcObject, autoPlay = false } = props;
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (!videoRef.current) {
      return;
    }
    if (srcObject instanceof MediaStream) {
      videoRef.current.srcObject = srcObject;
    }

    return () => {
      if (!videoRef.current) {
        return;
      }
      videoRef.current.srcObject = null;
    };
  }, [srcObject]);

  useImperativeHandle(ref, () => ({
    play: () => {
      if (!videoRef.current) {
        throw new Error('no video ref');
      }
      if (videoRef.current.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
        videoRef.current.play();
      } else {
        videoRef.current.addEventListener('canplay', () =>
          videoRef.current?.play(),
        );
      }
    },
    raw: () => videoRef.current!,
  }));

  return (
    <Box
      sx={{
        '& video': {
          backgroundColor: 'var(--container-bg-5)',
        },
        height: '100%',
        width: '100%',
      }}
    >
      <video
        width={'100%'}
        height={'100%'}
        ref={videoRef}
        src={src}
        autoPlay={autoPlay}
      />
    </Box>
  );
});

export default Player;
