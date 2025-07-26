import { CanvasPlugin } from '../../type';
import useCanvasStore from '../store';
import {
  Menu,
  MenuItem,
  MenuList,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import React from 'react';
import { Box } from '@mui/material';
import { useEffect } from 'react';
import { RestartAlt } from '@mui/icons-material';
import Tooltip from '../../builtIn/components/Tooltip';
import { InputCTE } from '../../../hoc/common';
import { useState } from 'react';
import { MoreHoriz } from '@mui/icons-material';
import { LockOpen, Lock } from '@mui/icons-material';
import Hammer from 'hammerjs';
import styles from './index.css';
import useDragStore from '../../drag/dragStore';
import { FullscreenExit } from '@mui/icons-material';
import { Fullscreen } from '@mui/icons-material';
import { useInsertionEffect } from 'react';
import { closeFullscreen, openFullscreen } from '../../../utils/common';
import { useTransition } from 'react';
import { includes, throttle } from 'lodash-es';

class CanvasResizePlugin implements CanvasPlugin {
  id: string = 'canvas-resize';

  resizeStep = 0.05;

  height = 25;

  minScale = 0.05;

  maxScale = 5;

  factor = 0.01;

  viewPortStep = 1;

  quickResolution = [
    {
      x: 390,
      y: 844,
    },
    {
      x: 1280,
      y: 720,
    },
    {
      x: 1366,
      y: 768,
    },
    {
      x: 1920,
      y: 1080,
    },
    {
      x: 2560,
      y: 1440,
    },
    {
      x: 3440,
      y: 1440,
    },
    {
      x: 3840,
      y: 2160,
    },
    {
      x: 5120,
      y: 2160,
    },
    {
      x: 5120,
      y: 2880,
    },
  ];

  render() {
    const scale = useCanvasStore((state) => state.scale);
    const viewPort = useCanvasStore((state) => state.viewPort);
    const contentPos = useCanvasStore((state) => state.contentPos);
    const locked = useCanvasStore((state) => state.locked);
    const isResizing = useCanvasStore((state) => state.isResizing);
    const isDragging = useDragStore((state) => state.isDragging);
    const fullscreen = useCanvasStore((state) => state.fullscreen);

    const [quickResAnchor, setQuickResAnchor] = useState<any>(null);
    const [pending, startTransition] = useTransition();

    useEffect(() => {
      if (locked) {
        return;
      }
      const canvasContainerInner = document.getElementById(
        'canvas-container-inner',
      );
      const canvasContainer = document.getElementById('canvas-container');
      const canvasViewPort = document.getElementById('canvas-view-port');
      if (!canvasContainerInner || !canvasContainer || !canvasViewPort) {
        return;
      }
      canvasContainerInner.style.transformOrigin = '0 0';
      const abortController = new AbortController();
      const onWheel = (e) => {
        const { viewPort, scale, contentPos } = useCanvasStore.getState();
        e.preventDefault();
        if (e.ctrlKey) {
          // zoom in and out
          // 计算缩放倍率
          const isZoomIn = e.deltaY < 0;
          const velocity = Math.abs(e.deltaY);
          const nextScale = isZoomIn
            ? (1 + this.factor * velocity) * scale
            : (1 - this.factor * velocity) * scale;
          const finalScale = Math.min(
            Math.max(nextScale, this.minScale),
            this.maxScale,
          );

          if (finalScale === scale) {
            return;
          }

          const rect = canvasContainerInner.getBoundingClientRect();
          const mouseX = e.clientX - rect.left;
          const mouseY = e.clientY - rect.top;
          contentPos.x += mouseX * (1 - finalScale / scale);
          contentPos.y += mouseY * (1 - finalScale / scale);

          useCanvasStore.setState({
            scale: finalScale,
            contentPos: { ...contentPos },
          });
        } else {
          if (e.deltaX !== 0) {
            viewPort.x -= this.viewPortStep * e.deltaX;
          }
          if (e.deltaY !== 0) {
            viewPort.y -= this.viewPortStep * e.deltaY;
          }
          useCanvasStore.setState({ viewPort: { ...viewPort } });
        }
      };
      canvasContainer.addEventListener('wheel', onWheel, {
        passive: false,
        signal: abortController.signal,
      });

      return () => {
        abortController.abort();
        canvasContainer.removeEventListener('wheel', onWheel);
      };
    }, [locked]);

    useEffect(() => {
      if (locked || isResizing || isDragging) {
        return;
      }
      const canvasContainer = document.getElementById('canvas-container');
      if (!canvasContainer) {
        return;
      }
      const mc = new Hammer(canvasContainer, {
        recognizers: [
          [
            Hammer.Pan,
            {
              direction: Hammer.DIRECTION_ALL, // 允许所有方向移动
              threshold: 2, // 移动3px后触发
              pointers: 1, // 只需要一个指针(鼠标)
            },
          ],
        ],
      });

      mc.on('pan', (e) => {
        if (includes(e.target.className, 'react-flow')) {
          return;
        }
        const viewPort = useCanvasStore.getState().viewPort;
        if (e.deltaX !== 0) {
          viewPort.x += this.viewPortStep * e.velocityX * 10;
        }
        if (e.deltaY !== 0) {
          viewPort.y += this.viewPortStep * e.velocityY * 10;
        }
        useCanvasStore.setState({ viewPort: { ...viewPort } });
      });
      return () => {
        mc.destroy();
      };
    }, [locked, isResizing, isDragging]);

    useInsertionEffect(() => {
      const canvasContainer = document.getElementById('canvas-container');
      if (!canvasContainer) {
        return;
      }
      if (fullscreen) {
        openFullscreen(canvasContainer);
      } else {
        closeFullscreen();
      }
    }, [fullscreen]);

    return (
      <>
        {!locked && (
          <Box sx={{ position: 'absolute', bottom: 50, left: 10 }}>
            <ToggleButtonGroup
              size="small"
              sx={{
                display: 'flex',
                alignItems: 'center',
                bgcolor: 'background.paper',
              }}
            >
              <ToggleButton
                sx={{ height: this.height }}
                size="small"
                value={'minus'}
                disabled={scale <= this.minScale}
                onClick={() =>
                  useCanvasStore.setState({
                    scale: Math.max(scale - this.resizeStep, this.minScale),
                  })
                }
              >
                -
              </ToggleButton>
              <Typography
                sx={{
                  height: this.height,
                  border: '1px solid var(--border-3)',
                  borderLeft: 'none',
                  p: '0 2px',
                  width: 32,
                  textAlign: 'center',
                }}
                fontSize={11}
                lineHeight={`${this.height}px`}
              >
                {(scale * 100).toFixed(0)}%
              </Typography>
              <ToggleButton
                sx={{ height: this.height }}
                size="small"
                value={'plus'}
                disabled={scale >= this.maxScale}
                onClick={() =>
                  useCanvasStore.setState({
                    scale: Math.min(scale + this.resizeStep, this.maxScale),
                  })
                }
              >
                +
              </ToggleButton>
            </ToggleButtonGroup>
          </Box>
        )}
        {!locked && (
          <Box
            sx={{ position: 'absolute', bottom: 50, right: 110 }}
            className={styles['resolution-panel']}
          >
            <Tooltip title="分辨率" placement="top" arrow enterDelay={500}>
              <Box
                sx={{
                  bgcolor: 'background.paper',
                  border: '1px solid var(--border-3)',
                  height: 25,
                  display: 'flex',
                  alignItems: 'center',
                }}
                onKeyDown={(e) => e.stopPropagation()}
              >
                <Box
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-around',
                  }}
                >
                  <Box flex={1} display={'flex'}>
                    <InputCTE
                      value={contentPos.width}
                      onChange={(width) => {
                        useCanvasStore.setState({
                          contentPos: {
                            ...contentPos,
                            width: Math.max(Math.min(Number(width), 5000), 100),
                          },
                        });
                      }}
                      editorProps={{
                        type: 'number',
                        inputProps: {
                          min: 100,
                          max: 5000,
                        },
                      }}
                    />
                  </Box>
                  <Typography
                    color="textDisabled"
                    display={'flex'}
                    alignItems={'center'}
                    fontSize={13}
                  >
                    x
                  </Typography>
                  <Box flex={1} display={'flex'}>
                    <InputCTE
                      value={contentPos.height}
                      onChange={(height) =>
                        useCanvasStore.setState({
                          contentPos: {
                            ...contentPos,
                            height: Math.max(
                              Math.min(Number(height), 5000),
                              100,
                            ),
                          },
                        })
                      }
                      editorProps={{
                        type: 'number',
                        inputProps: {
                          min: 100,
                          max: 5000,
                        },
                      }}
                    />
                  </Box>
                  <ToggleButton
                    sx={{
                      height: this.height,
                      fontSize: 12,
                      borderRadius: 0,
                      border: 'none',
                      borderLeft: '1px solid var(--border-3)',
                      width: 25,
                    }}
                    size="small"
                    value={'plus'}
                    onClick={(e) => setQuickResAnchor(e.currentTarget)}
                  >
                    <MoreHoriz fontSize="inherit" />
                  </ToggleButton>
                </Box>
              </Box>
            </Tooltip>
          </Box>
        )}

        <Box
          sx={{
            right: 10,
            bottom: 50,
            position: 'absolute',
            bgcolor: 'background.paper',
          }}
        >
          <ToggleButtonGroup>
            <Tooltip
              title={locked ? '解锁视口' : '锁定视口'}
              enterDelay={500}
              arrow
              placement="top"
            >
              <ToggleButton
                sx={{
                  height: this.height,
                  fontSize: 12,
                  borderRadius: 0,
                }}
                size="small"
                value={'plus'}
                onClick={() => useCanvasStore.setState({ locked: !locked })}
              >
                {locked ? (
                  <Lock fontSize="inherit" />
                ) : (
                  <LockOpen fontSize="inherit" />
                )}
              </ToggleButton>
            </Tooltip>
            <Tooltip title="重置视口" enterDelay={500} arrow placement="top">
              <ToggleButton
                sx={{
                  height: this.height,
                  fontSize: 12,
                  borderRadius: 0,
                }}
                size="small"
                value={'plus'}
                onClick={() => useCanvasStore.getState().resetContainer()}
              >
                <RestartAlt fontSize="inherit" />
              </ToggleButton>
            </Tooltip>
            <Tooltip
              title={fullscreen ? '退出全屏' : '全屏'}
              enterDelay={500}
              arrow
              placement="top"
            >
              <ToggleButton
                sx={{
                  height: this.height,
                  fontSize: 12,
                  borderRadius: 0,
                }}
                size="small"
                value={'plus'}
                onClick={() =>
                  useCanvasStore.setState({ fullscreen: !fullscreen })
                }
              >
                {fullscreen ? (
                  <FullscreenExit fontSize="inherit" />
                ) : (
                  <Fullscreen fontSize="inherit" />
                )}
              </ToggleButton>
            </Tooltip>
          </ToggleButtonGroup>
        </Box>
        <Menu
          open={Boolean(quickResAnchor)}
          anchorEl={quickResAnchor}
          onClose={() => setQuickResAnchor(null)}
          transformOrigin={{
            vertical: 'bottom',
            horizontal: 'left',
          }}
          anchorOrigin={{
            vertical: 'top',
            horizontal: 'left',
          }}
        >
          <MenuList disablePadding dense>
            {this.quickResolution.map(({ x, y }, idx) => {
              return (
                <MenuItem
                  sx={{ fontSize: 12 }}
                  key={idx}
                  onClick={() => {
                    useCanvasStore.setState({
                      contentPos: {
                        ...contentPos,
                        width: x,
                        height: y,
                      },
                    });
                    setQuickResAnchor(null);
                  }}
                >{`${x} x ${y}`}</MenuItem>
              );
            })}
          </MenuList>
        </Menu>
      </>
    );
  }
}

export default CanvasResizePlugin;
