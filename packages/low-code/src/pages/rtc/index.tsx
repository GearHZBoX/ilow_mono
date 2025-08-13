import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Container,
  Divider,
  Grid,
  IconButton,
  List,
  ListItem,
  ListItemButton,
  ListItemText,
  Paper,
  TextField,
  Typography,
  alpha,
  useTheme,
} from '@mui/material';
import VideocamIcon from '@mui/icons-material/Videocam';
import PersonAddIcon from '@mui/icons-material/PersonAdd';
import CloseIcon from '@mui/icons-material/Close';
import RefreshIcon from '@mui/icons-material/Refresh';
import BlurOnIcon from '@mui/icons-material/BlurOn';
import BlurOffIcon from '@mui/icons-material/BlurOff';
import SettingsIcon from '@mui/icons-material/Settings';
import React, { useRef } from 'react';
import { useEffect } from 'react';
import { useState } from 'react';
import { informError, informSuccess, informWarning } from '../../utils/inform';
import IRtcClientFactory, { IRtcClient } from './RtcClient';
import { VideoStreamProcessor } from './BackgroundBlur';

const Rtc = () => {
  const theme = useTheme();
  const flagRef = useRef(false);
  const clientRef = useRef<IRtcClient | undefined>(null);
  const [target, setTarget] = useState('');
  const [targets, setTargets] = useState<string[]>([]);
  const playerRef = useRef<HTMLVideoElement>(null);
  const [clientId, setClientId] = useState('');
  const [isConnecting, setIsConnecting] = useState(false);
  const [availableClients, setAvailableClients] = useState<string[]>([]);
  const [isLoadingClients, setIsLoadingClients] = useState(false);
  const pollingClientsIntervalRef = useRef<any>(0);
  const [isBlurEnabled, setIsBlurEnabled] = useState(false);
  const [blurAmount, setBlurAmount] = useState(50);

  useEffect(() => {
    if (!flagRef.current) {
      (async () => {
        flagRef.current = true;
        const client = (await IRtcClientFactory.create({
          communicationType: 'websocket',
          url:
            process.env.NODE_ENV === 'development'
              ? `ws://${window.location.hostname}:4001`
              : `wss://${window.location.hostname}/ws/rtc`,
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

        // 监听客户端列表更新事件
        client.on('clientsList', (clients: string[]) => {
          setAvailableClients(clients);
          setIsLoadingClients(false);
        });

        client.on('closeRemote', (data) => {
          if (!data.source) {
            return;
          }
          setTargets((targets) => {
            return targets.filter((id) => id !== data.source);
          });
        });

        // 获取可用客户端列表
        fetchAvailableClients();
      });
    }

    return () => {
      console.log('stop');
      // 清理背景虚化资源
      if (clientRef.current?.getVideoProcessor()) {
        clientRef.current.getVideoProcessor()?.stop();
      }
      clientRef.current?.stop();
    };
  }, []);

  // 获取可用客户端列表
  const fetchAvailableClients = async () => {
    if (!clientRef.current) return;

    try {
      setIsLoadingClients(true);
      const clients = await clientRef.current.getAvailableClients();
      setAvailableClients(clients);
    } catch (error) {
      console.error('获取客户端列表失败:', error);
      informError('获取客户端列表失败');
    } finally {
      setIsLoadingClients(false);
    }
  };

  useEffect(() => {
    pollingClientsIntervalRef.current = setInterval(() => {
      fetchAvailableClients();
    }, 1000);

    return () => {
      clearInterval(pollingClientsIntervalRef.current);
    };
  }, []);

  // 处理选择客户端
  const handleSelectClient = (clientId: string) => {
    setTarget(clientId);
  };

  // 处理连接请求
  const handleConnect = () => {
    if (!target.trim()) {
      informWarning('请输入目标ID');
      return;
    }

    setIsConnecting(true);

    try {
      if (targets.includes(target)) {
        informWarning('已经与该目标建立连接');
        setIsConnecting(false);
        return;
      }
      clientRef.current?.establish(target);

      // 添加连接目标
      setTargets([...targets, target]);
      setTarget('');

      // 显示成功通知
      informSuccess(`已成功连接到用户 ${target}`);

      // 监听连接状态
      clientRef.current?.on('connectionStateChange', (state, targetId) => {
        if (targetId === target) {
          if (state === 'disconnected' || state === 'failed') {
            informError(`与用户 ${targetId} 的连接已断开`);
          } else if (state === 'connected') {
            informSuccess(`与用户 ${targetId} 的连接已建立`);
          }
        }
      });
    } catch (error) {
      console.error('连接失败:', error);
      informWarning('连接失败，请重试');
    } finally {
      setIsConnecting(false);
    }
  };

  // 处理断开连接
  const handleDisconnect = (targetId: string) => {
    try {
      // 查找连接并关闭
      const connection = clientRef.current?.connections.find(
        (c) => c.target === targetId,
      );

      if (connection) {
        clientRef.current?.closeConnection(connection);

        // 从目标列表中移除
        setTargets(targets.filter((id) => id !== targetId));

        // 显示通知
        informSuccess(`已断开与用户 ${targetId} 的连接`);
      } else {
        informWarning(`找不到与用户 ${targetId} 的连接`);
      }
    } catch (error) {
      console.error('断开连接失败:', error);
      informError('断开连接失败，请重试');
    }
  };

  // 切换背景虚化
  const toggleBlur = async () => {
    const newBlurState = !isBlurEnabled;
    setIsBlurEnabled(newBlurState);

    try {
      if (clientRef.current) {
        if (newBlurState) {
          await clientRef.current.enableBackgroundBlur();
        } else {
          await clientRef.current.disableBackgroundBlur();
        }
      }
      informSuccess(newBlurState ? '背景虚化已开启' : '背景虚化已关闭');
    } catch (error) {
      console.error('切换背景虚化失败:', error);
      informError('背景虚化功能暂时不可用');
      setIsBlurEnabled(!newBlurState); // 恢复状态
    }
  };

  // 调整虚化程度
  const handleBlurAmountChange = (event: any) => {
    const newAmount = parseInt(event.target.value);
    setBlurAmount(newAmount);
    if (clientRef.current) {
      clientRef.current.setBlurAmount(newAmount);
    }
  };

  const containerRef = useRef(null);

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      <Paper
        elevation={3}
        sx={{
          p: 3,
          borderRadius: 2,
          background: `linear-gradient(145deg, ${alpha(theme.palette.background.paper, 0.9)}, ${alpha(theme.palette.background.default, 0.95)})`,
          backdropFilter: 'blur(10px)',
        }}
      >
        <Box
          sx={{
            mb: 3,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center' }}>
            <VideocamIcon
              sx={{ mr: 1, color: theme.palette.primary.main, fontSize: 28 }}
            />
            <Typography variant="h5" fontWeight="bold" color="primary">
              实时视频通话
            </Typography>
          </Box>

          <Card
            variant="outlined"
            sx={{
              px: 2,
              py: 0.5,
              borderRadius: 2,
              bgcolor: alpha(theme.palette.primary.main, 0.1),
              borderColor: alpha(theme.palette.primary.main, 0.3),
            }}
          >
            <Typography variant="subtitle2" color="primary.dark">
              您的ID:{' '}
              <strong
                style={{ cursor: 'pointer' }}
                onClick={() => {
                  if (clientId) {
                    navigator.clipboard.writeText(clientId);
                    informSuccess('ID已复制到剪贴板');
                  }
                }}
                title="点击复制ID"
              >
                {clientId || '正在连接...'}
              </strong>
            </Typography>
          </Card>
        </Box>

        <Divider sx={{ mb: 3 }} />

        <Grid container spacing={2} sx={{ mb: 3 }}>
          <Grid item xs={12} md={8}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
              <TextField
                fullWidth
                variant="outlined"
                size="small"
                disabled
                label="选择客户端"
                placeholder="选择客户端"
                value={target}
                onChange={(e) => setTarget(e.target.value)}
                sx={{
                  '& .MuiOutlinedInput-root': {
                    borderRadius: 2,
                  },
                }}
              />
              <Button
                variant="contained"
                color="primary"
                disabled={isConnecting || !target.trim() || target === clientId}
                onClick={handleConnect}
                startIcon={<PersonAddIcon />}
                sx={{
                  borderRadius: 2,
                  px: 1,
                  py: 1,
                  textTransform: 'none',
                  fontWeight: 'bold',
                  width: 100,
                }}
              >
                <span>
                  {isConnecting
                    ? '连接中...'
                    : target === clientId
                      ? '无法连接自己'
                      : '连接'}
                </span>
              </Button>
            </Box>
          </Grid>
          <Grid item xs={12} md={4}>
            <Paper
              variant="outlined"
              sx={{
                height: '100%',
                borderRadius: 2,
                p: 1,
                position: 'relative',
              }}
            >
              <Box
                sx={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  mb: 1,
                }}
              >
                <Typography variant="subtitle2" color="text.secondary">
                  可连接的客户端
                </Typography>
              </Box>
              <List dense sx={{ maxHeight: 150, overflow: 'auto', pt: 0 }}>
                {availableClients.length > 0 ? (
                  availableClients.map((clientId) => (
                    <ListItem key={clientId} disablePadding>
                      <ListItemButton
                        disabled={targets.includes(clientId)}
                        onClick={() => handleSelectClient(clientId)}
                        dense
                        sx={{ borderRadius: 1 }}
                      >
                        <ListItemText primary={clientId} />
                      </ListItemButton>
                    </ListItem>
                  ))
                ) : (
                  <ListItem>
                    <ListItemText
                      primary={'暂无可连接的客户端'}
                      primaryTypographyProps={{
                        color: 'text.secondary',
                        fontSize: 14,
                      }}
                    />
                  </ListItem>
                )}
              </List>
            </Paper>
          </Grid>
        </Grid>

        <Box sx={{ mb: 2 }}>
          <Box
            sx={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              mb: 2,
            }}
          >
            <Typography
              variant="h6"
              sx={{ fontWeight: 'medium', color: 'text.secondary' }}
            >
              视频区域
            </Typography>
            {/* {isBlurEnabled && (
              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 2,
                  minWidth: 200,
                }}
              >
                <Typography variant="caption" color="text.secondary">
                  虚化程度:
                </Typography>
                <TextField
                  type="range"
                  size="small"
                  value={blurAmount}
                  onChange={handleBlurAmountChange}
                  inputProps={{
                    min: 1,
                    max: 30,
                    step: 1,
                  }}
                  sx={{ width: 100 }}
                />
                <Typography variant="caption" color="text.secondary">
                  {blurAmount}px
                </Typography>
              </Box>
            )} */}
          </Box>
          <Grid container spacing={2}>
            <Grid item xs={12} md={4}>
              <Paper
                elevation={2}
                sx={{
                  height: 240,
                  borderRadius: 2,
                  overflow: 'hidden',
                  position: 'relative',
                  bgcolor: 'black',
                }}
              >
                <video
                  height="100%"
                  width="100%"
                  ref={playerRef}
                  autoPlay
                  playsInline
                  muted
                  style={{ objectFit: 'cover' }}
                />
                <Box
                  sx={{
                    position: 'absolute',
                    bottom: 0,
                    left: 0,
                    right: 0,
                    p: 1,
                    bgcolor: 'rgba(0,0,0,0.5)',
                    color: 'white',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <Typography variant="caption" sx={{ fontWeight: 'medium' }}>
                    您的视频
                  </Typography>
                  <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
                    <IconButton
                      size="small"
                      color={isBlurEnabled ? 'primary' : 'secondary'}
                      onClick={toggleBlur}
                      sx={{
                        minWidth: 'auto',
                        px: 1,
                        py: 0.5,
                        fontSize: '0.7rem',
                        textTransform: 'none',
                      }}
                    >
                      {isBlurEnabled ? <BlurOnIcon /> : <BlurOffIcon />}
                    </IconButton>
                  </Box>
                </Box>
              </Paper>
            </Grid>

            {targets.map((targetId, index) => (
              <Grid item xs={12} md={4} key={targetId}>
                <Paper
                  elevation={2}
                  sx={{
                    height: 240,
                    borderRadius: 2,
                    overflow: 'hidden',
                    position: 'relative',
                    bgcolor: 'black',
                  }}
                >
                  <video
                    height="100%"
                    width="100%"
                    id={targetId}
                    autoPlay
                    playsInline
                    style={{ objectFit: 'cover' }}
                  />
                  <Box
                    sx={{
                      position: 'absolute',
                      bottom: 0,
                      left: 0,
                      right: 0,
                      p: 1,
                      bgcolor: 'rgba(0,0,0,0.5)',
                      color: 'white',
                    }}
                  >
                    <Typography variant="caption" sx={{ fontWeight: 'medium' }}>
                      用户 {targetId}
                    </Typography>
                  </Box>
                </Paper>
              </Grid>
            ))}

            {targets.length === 0 && (
              <Grid item xs={12} md={8}>
                <Paper
                  variant="outlined"
                  sx={{
                    height: 240,
                    borderRadius: 2,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderStyle: 'dashed',
                    borderColor: alpha(theme.palette.text.secondary, 0.3),
                  }}
                >
                  <Box sx={{ textAlign: 'center', p: 3 }}>
                    <PersonAddIcon
                      sx={{
                        fontSize: 40,
                        color: 'text.secondary',
                        opacity: 0.5,
                        mb: 1,
                      }}
                    />
                    <Typography color="text.secondary">
                      输入ID并点击连接按钮添加视频通话
                    </Typography>
                  </Box>
                </Paper>
              </Grid>
            )}
          </Grid>
        </Box>

        {targets.length > 0 && (
          <Box sx={{ mt: 3 }}>
            <Typography variant="subtitle2" color="text.secondary" gutterBottom>
              已连接用户 ({targets.length})
            </Typography>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
              {targets.map((targetId) => (
                <Chip
                  key={targetId}
                  label={targetId}
                  color="primary"
                  variant="outlined"
                  size="small"
                  deleteIcon={<CloseIcon fontSize="small" />}
                  onDelete={() => handleDisconnect(targetId)}
                  sx={{
                    '& .MuiChip-deleteIcon': {
                      color: theme.palette.error.main,
                      '&:hover': {
                        color: theme.palette.error.dark,
                      },
                    },
                  }}
                />
              ))}
            </Box>
          </Box>
        )}
      </Paper>
    </Container>
  );
};

export default Rtc;
