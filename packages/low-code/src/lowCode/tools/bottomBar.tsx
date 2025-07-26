import React from 'react';
import { AppBar, Divider, Toolbar, Typography } from '@mui/material';
import { useTheme } from '@mui/material';
import { Box } from '@mui/material';
import { useEffect } from 'react';
import { useState } from 'react';
import { monitorFPS } from '../performance/fpsMonitor';
import { useMemo } from 'react';
import { getPackageJSON } from '../misc';
import AdvancedLoading from '../../toys/advancedLoading';
import { animated, useTransition } from '@react-spring/web';
import { Sync } from '@mui/icons-material';
import styles from './index.scss';
import useGlobalStore from '../globalStore';
import { withErrorBoundary } from '../components/wrappers';
import { useMonitMemory, useMonitResource } from '../../utils/performance';
import { North } from '@mui/icons-material';
import { South } from '@mui/icons-material';
import { getReadableBytes } from '../../utils/common';
import Tooltip from '../builtIn/components/Tooltip';

const BottomBar = () => {
  const theme = useTheme();
  const [fps, setFps] = useState(0);

  useEffect(() => {
    const monitorHandler = (_fps) => {
      setFps(_fps.toFixed(0));
    };
    const { cancel } = monitorFPS(monitorHandler);
    return () => {
      cancel(monitorHandler);
    };
  }, []);

  const packageJSON = useMemo(() => {
    return getPackageJSON();
  }, []);

  const [squareVisible, setSquareVisible] = useState(false);

  const squareTransition = useTransition(squareVisible, {
    from: { opacity: 0, translateY: 0 },
    enter: { opacity: 1, translateY: -10 },
    leave: { opacity: 0, translateY: 0 },
  });

  const saving = useGlobalStore((state) => state.saving);

  const { download, upload } = useMonitResource();

  const memoryInfo = useMonitMemory();

  return (
    <AppBar
      position="fixed"
      sx={{
        top: 'auto',
        bottom: 0,
        zIndex: theme.zIndex.drawer + 1,
        backgroundColor: 'var(--container-bg-3)',
        minWidth: 708,
      }}
    >
      <Toolbar
        style={{
          minHeight: 20,
        }}
      >
        <Box position={'relative'} display={'flex'}>
          <Typography
            onMouseOver={() => setSquareVisible(true)}
            onMouseOut={() => setSquareVisible(false)}
            fontSize={10}
            color="info"
          >
            {fps} FPS
          </Typography>
          {squareTransition((style, item) => {
            return (
              item && (
                <animated.div
                  style={{
                    position: 'absolute',
                    top: -60,
                    left: -33,
                    pointerEvents: 'none',
                    ...style,
                  }}
                >
                  <AdvancedLoading size={10} />
                </animated.div>
              )
            );
          })}
        </Box>
        <Box pl={2} display={'flex'} alignItems={'center'} fontSize={12}>
          <Typography color="success" fontSize={10}>
            {getReadableBytes(download)}/s
          </Typography>
          <South color="success" fontSize="inherit" />
          <Typography pl={1} color="error" fontSize={10}>
            {getReadableBytes(upload)}/s
          </Typography>
          <North color="error" fontSize="inherit" />
        </Box>
        {memoryInfo && (
          <Box pl={2} display={'flex'} alignItems={'center'} fontSize={12}>
            <Tooltip title="内存使用情况" arrow>
              <Typography fontSize={10} color="warning">
                {getReadableBytes(memoryInfo.usedJSHeapSize)}
              </Typography>
            </Tooltip>
          </Box>
        )}
        <Box flex={1} sx={{ ml: 1 }} fontSize={15}>
          <Sync
            fontSize="inherit"
            color="disabled"
            className={styles['saving']}
            sx={{
              visibility: saving ? 'visible' : 'hidden',
            }}
          />
        </Box>
        <Typography fontSize={10} color="textDisabled">
          © 2025 Zhixian He | Powered By React & MaterialUI
          [Email/757461378@qq.com]
        </Typography>
        <Divider orientation="vertical" sx={{ padding: '0 5px' }} />
        <Typography fontSize={10} color="textDisabled">
          {packageJSON.version}
        </Typography>
      </Toolbar>
    </AppBar>
  );
};

export default withErrorBoundary(BottomBar);
