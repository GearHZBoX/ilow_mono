import {
  Box,
  CircularProgress,
  LinearProgress,
  Typography,
} from '@mui/material';
import React, { useState } from 'react';
import { Suspense } from 'react';
import { lazy } from 'react';
import { useMemo } from 'react';
import { createPortal } from 'react-dom';
import Logo from './assets/images/ilowent.svg';
import styles from './index.scss';
import { ReactNode } from 'react';
import { FC } from 'react';

export interface IProps {
  asyncImport: () => Promise<any>;
  showLoadingPage?: boolean;
  showProgress?: boolean;
  showLogo?: boolean;
  content?: ReactNode;
  propsForLazy?: any;
  showCircurlarProgress?: boolean;
  preserveUserLayout?: boolean;
}

const cache = new Map();

export const LazyComponent: FC<IProps> = ({
  asyncImport,
  showLoadingPage = false,
  showProgress = true,
  showLogo = true,
  content = null,
  propsForLazy = {},
  showCircurlarProgress = false,
  preserveUserLayout = false,
}) => {
  const [loading, setLoading] = useState(true);
  const [progress, setProgress] = useState(0);

  const Component = useMemo(() => {
    if (cache.has(asyncImport)) {
      setLoading(false);
      setProgress(100);
      return cache.get(asyncImport).default;
    }
    const time1 = performance.now();
    let timeoutHandle: any = 0;
    const inc = () => {
      setProgress((prev) => {
        if (prev >= 99.5) {
          clearTimeout(timeoutHandle);
          return prev;
        }
        if (prev < 50) {
          return Math.min(prev + Math.random() * 2, 50);
        }
        if (prev < 90) {
          return Math.min(prev + Math.random() * 1, 90);
        }
        return Math.min(prev + Math.random() * 0.5, 99.5);
      });
      timeoutHandle = setTimeout(inc, 100);
    };
    if (showCircurlarProgress) {
      inc();
    }
    return lazy(() =>
      asyncImport()
        .then((res) => {
          const time2 = performance.now();
          const cost = time2 - time1;
          cache.set(asyncImport, res);
          console.log(
            `load aysnc component ${res.default?.name || 'unknown'} cost`,
            cost.toFixed(2),
            'ms',
          );
          clearTimeout(timeoutHandle);
          setProgress(100);
          if (progress < 99.5) {
            // 预留动画播放事件
            return new Promise((resolve) => {
              setTimeout(() => resolve(res), 300);
            });
          }
          return res;
        })
        .catch(() => {
          clearTimeout(timeoutHandle);
        })
        .finally(() => {
          setLoading(false);
        }),
    );
  }, [asyncImport]);

  return (
    <>
      {loading &&
        showLoadingPage &&
        createPortal(
          <Box
            position={'absolute'}
            height={'100vh'}
            width={'100vw'}
            left={0}
            top={0}
            display={'flex'}
            alignItems={'center'}
            justifyContent={'center'}
            bgcolor={'var(--container-bg-2)'}
            zIndex={1209}
            flexDirection={'column'}
          >
            {showProgress && (
              <LinearProgress
                sx={{
                  width: '100%',
                  position: 'fixed',
                  top: 0,
                }}
              />
            )}
            {showLogo && (
              <Logo
                className={styles.logo}
                width={350}
                fill="var(--text-logo-1)"
              />
            )}
            {showCircurlarProgress && (
              <Box position={'relative'}>
                <CircularProgress
                  variant="determinate"
                  thickness={4}
                  size={38}
                  value={progress}
                />
                <Typography
                  sx={{
                    position: 'absolute',
                    left: '50%',
                    top: '50%',
                    transform: 'translateX(-50%) translateY(-50%)',
                  }}
                  fontSize={10}
                >
                  {progress.toFixed(0)}%
                </Typography>
              </Box>
            )}
            <Box pt={1}>{content}</Box>
          </Box>,
          preserveUserLayout
            ? document.getElementById('user-layout-content')! ||
                document.getElementById('root')!
            : document.getElementById('root')!,
        )}
      <Suspense>
        <Component {...propsForLazy} />
      </Suspense>
    </>
  );
};
