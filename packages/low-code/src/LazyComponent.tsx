import {
  Box,
  CircularProgress,
  LinearProgress,
  Typography,
} from '@mui/material';
import React, { useState, useEffect } from 'react';
import { Suspense } from 'react';
import { lazy } from 'react';
import { useMemo, useRef } from 'react';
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

  // 使用useRef保存组件实例，避免重复创建
  const componentRef = useRef<any>(null);

  // 使用useRef保存定时器句柄，避免内存泄漏
  const timeoutHandleRef = useRef<any>(null);

  // 组件卸载时清理定时器
  useEffect(() => {
    return () => {
      if (timeoutHandleRef.current) {
        clearTimeout(timeoutHandleRef.current);
      }
    };
  }, []);

  // 使用useMemo创建组件，但在热更新时允许重新创建
  const Component = useMemo(() => {
    // 在开发环境中，如果启用了热更新，不使用缓存
    if (process.env.NODE_ENV === 'development' && module.hot) {
      // 清除之前的缓存
      cache.delete(asyncImport);
      componentRef.current = null;
    } else {
      // 如果已经创建过组件，直接返回
      if (componentRef.current) {
        return componentRef.current;
      }

      // 如果缓存中已有该组件，直接使用缓存
      if (cache.has(asyncImport)) {
        setLoading(false);
        setProgress(100);
        componentRef.current = lazy(() =>
          Promise.resolve(cache.get(asyncImport)),
        );
        return componentRef.current;
      }
    }

    const time1 = performance.now();

    // 进度条增长函数
    const inc = () => {
      setProgress((prev) => {
        if (prev >= 99.5) {
          clearTimeout(timeoutHandleRef.current);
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
      timeoutHandleRef.current = setTimeout(inc, 100);
    };

    if (showCircurlarProgress) {
      inc();
    }

    // 创建懒加载组件
    componentRef.current = lazy(() => {
      // 使用单例模式确保只加载一次
      const importPromise = asyncImport()
        .then((res) => {
          const time2 = performance.now();
          const cost = time2 - time1;
          cache.set(asyncImport, res);
          console.log(
            `加载异步组件 ${res.default?.name || '未知组件'} 耗时`,
            cost.toFixed(2),
            'ms',
          );
          clearTimeout(timeoutHandleRef.current);
          setProgress(100);

          // 使用闭包捕获当前的progress值，而不是依赖于外部的progress状态
          const currentProgress = progress;
          if (currentProgress < 99.5) {
            // 预留动画播放时间
            return new Promise((resolve) => {
              setTimeout(() => resolve(res), 300);
            });
          }
          return res;
        })
        .catch((error) => {
          console.error('组件加载失败:', error);
          clearTimeout(timeoutHandleRef.current);
          throw error; // 重新抛出错误，让Suspense的fallback能够捕获
        })
        .finally(() => {
          setLoading(false);
        });

      return importPromise;
    });

    return componentRef.current;
    // 移除asyncImport依赖，避免重新创建组件
  }, []);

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
      <Suspense
        fallback={
          showLoadingPage ? null : (
            <Box
              display="flex"
              justifyContent="center"
              alignItems="center"
              minHeight="200px"
            >
              {showCircurlarProgress ? <CircularProgress size={24} /> : null}
            </Box>
          )
        }
      >
        <Component {...propsForLazy} />
      </Suspense>
    </>
  );
};
