import React, { useEffect, useRef, useState } from 'react';
import { Device } from 'mediasoup-client';
import { getMediaStream } from '../../utils/im';
import { Box, Button, Grid, Typography } from '@mui/material';

// 定义信令消息类型
enum SignalType {
  Connect = 'connect',
  Connected = 'connected',
  GetRouterRtpCapabilities = 'getRouterRtpCapabilities',
  RouterRtpCapabilities = 'routerRtpCapabilities',
  CreateTransport = 'createTransport',
  TransportCreated = 'transportCreated',
  ConnectTransport = 'connectTransport',
  TransportConnected = 'transportConnected',
  Produce = 'produce',
  Produced = 'produced',
  GetProducers = 'getProducers',
  ProducersList = 'producersList',
  Subscribe = 'subscribe',
  Subscribed = 'subscribed',
  NewProducer = 'newProducer',
  ProducerClosed = 'producerClosed',
  Heartbeat = 'heartbeat',
  HeartbeatAck = 'heartbeat_ack',
}

const iceServers = [
  {
    urls: 'stun:stun.l.google.com:19302',
  },
  {
    urls: 'turn:ilowent.com:3478',
    username: 'ilowent',
    credential: 'SpritBabe@123456',
  },
];

const Sfu = () => {
  // 状态
  const [connected, setConnected] = useState(false);
  const [clientId, setClientId] = useState('');
  const [remoteStreams, setRemoteStreams] = useState<Map<string, MediaStream>>(
    new Map(),
  );
  const [remoteAudioStreams, setRemoteAudioStreams] = useState<
    Map<string, MediaStream>
  >(new Map());
  const [isJoined, setIsJoined] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  // Refs
  const wsRef = useRef<WebSocket | null>(null);
  const deviceRef = useRef<Device | null>(null);
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const sendTransportRef = useRef<any>(null);
  const recvTransportRef = useRef<any>(null);
  const producersRef = useRef<Map<string, any>>(new Map());
  const consumersRef = useRef<Map<string, any>>(new Map());
  const producingRef = useRef<boolean>(false);

  // 心跳相关
  const heartbeatIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const lastHeartbeatAckRef = useRef<number>(Date.now());
  const heartbeatTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // 启动心跳机制
  const startHeartbeat = () => {
    console.log('启动心跳机制...');

    // 清除可能存在的旧心跳计时器
    if (heartbeatIntervalRef.current) {
      clearInterval(heartbeatIntervalRef.current);
    }

    if (heartbeatTimeoutRef.current) {
      clearTimeout(heartbeatTimeoutRef.current);
    }

    // 设置定期发送心跳的计时器（每25秒发送一次）
    heartbeatIntervalRef.current = setInterval(() => {
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        console.log('发送心跳...');
        sendMessage({ type: SignalType.Heartbeat });

        // 设置心跳超时检查
        if (heartbeatTimeoutRef.current) {
          clearTimeout(heartbeatTimeoutRef.current);
        }

        // 如果30秒内没有收到心跳确认，则认为连接已断开
        heartbeatTimeoutRef.current = setTimeout(() => {
          const timeSinceLastAck = Date.now() - lastHeartbeatAckRef.current;
          if (timeSinceLastAck > 30000) {
            // 30秒超时
            console.warn('心跳超时，重新连接...');
            // 关闭当前连接
            if (wsRef.current) {
              wsRef.current.close();
            }
            // 重新初始化连接
            initWebSocket();
          }
        }, 30000);
      }
    }, 25000); // 25秒发送一次心跳
  };

  // 远程视频元素的引用
  const remoteVideosRef = useRef<Map<string, HTMLVideoElement>>(new Map());

  // 发送消息到信令服务器
  const sendMessage = (message: any) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(message));
    }
  };

  // 初始化 WebSocket 连接
  const initWebSocket = (cb?) => {
    console.log('初始化 WebSocket 连接...');
    const ws = new WebSocket(
      process.env.NODE_ENV === 'development'
        ? `ws://${window.location.hostname}:4002`
        : `wss://${window.location.hostname}/ws/sfu`,
    );
    wsRef.current = ws;

    ws.onopen = () => {
      console.log('WebSocket 连接已建立');
      setConnected(true);

      // 连接到 SFU 服务器
      sendMessage({
        type: SignalType.Connect,
        data: { clientId: `client-${Math.floor(Math.random() * 10000)}` },
      });

      cb?.();
    };

    ws.onmessage = async (event) => {
      const message = JSON.parse(event.data);
      console.log('收到消息:', message.type);

      // 更新最后一次心跳确认时间（对任何消息都更新，因为任何服务器响应都表明连接是活跃的）
      lastHeartbeatAckRef.current = Date.now();

      switch (message.type) {
        case SignalType.Connected:
          handleConnected(message);
          // 连接成功后启动心跳
          startHeartbeat();
          break;
        case SignalType.RouterRtpCapabilities:
          await handleRouterRtpCapabilities(message);
          break;
        case SignalType.TransportCreated:
          handleTransportCreated(message);
          break;
        case SignalType.TransportConnected:
          handleTransportConnected(message);
          break;
        case SignalType.Produced:
          handleProduced(message);
          break;
        case SignalType.ProducersList:
          handleProducersList(message);
          break;
        case SignalType.NewProducer:
          handleNewProducer(message);
          break;
        case SignalType.Subscribed:
          await handleSubscribed(message);
          break;
        case SignalType.ProducerClosed:
          handleProducerClosed(message);
          break;
        case SignalType.HeartbeatAck:
          // 收到心跳确认，更新最后确认时间
          console.log('收到心跳确认');
          lastHeartbeatAckRef.current = Date.now();
          break;
      }
    };

    ws.onclose = () => {
      console.log('WebSocket 连接已关闭');
      setConnected(false);
      setIsJoined(false);
    };

    ws.onerror = (error) => {
      console.error('WebSocket 错误:', error);
      setIsLoading(false);
    };
  };

  // 处理连接成功响应
  const handleConnected = (message: any) => {
    setClientId(message.data.clientId);
    console.log(`已连接，客户端ID: ${message.data.clientId}`);

    // 请求路由器 RTP 能力
    sendMessage({ type: SignalType.GetRouterRtpCapabilities });
  };

  const handleRouterRtpCapabilities = async (message: any) => {
    try {
      console.log('加载 mediasoup 设备...');
      const device = new Device();
      await device.load({ routerRtpCapabilities: message.data });
      deviceRef.current = device;
      console.log('设备已加载');

      // 创建发送传输
      sendMessage({
        type: SignalType.CreateTransport,
        data: { direction: 'send' },
      });
    } catch (error) {
      console.error('加载设备失败:', error);
      setIsLoading(false);
    }
  };

  // 处理传输创建响应
  const handleTransportCreated = (message: any) => {
    const { id, iceParameters, iceCandidates, dtlsParameters, direction } =
      message.data;

    const device = deviceRef.current;
    if (!device) {
      console.error('设备未初始化');
      setIsLoading(false);
      return;
    }

    try {
      if (direction === 'send') {
        console.log('创建发送传输...');
        const transport = device.createSendTransport({
          id,
          iceParameters,
          iceCandidates,
          dtlsParameters,
          iceServers,
        });

        transport.on('connect', ({ dtlsParameters }, callback, errback) => {
          console.log('发送传输 connect 事件');
          sendMessage({
            type: SignalType.ConnectTransport,
            data: {
              transportId: transport.id,
              dtlsParameters,
              direction: 'send',
            },
          });

          // 保存回调函数，等待服务器确认
          (transport as any)._connectCallback = callback;
        });

        // 监听 ICE 连接状态变化
        transport.on('connectionstatechange', (state) => {
          console.log(`发送传输连接状态变为: ${state}`);

          // 当 ICE 连接失败时，尝试重启 ICE
          if (state === 'failed') {
            console.warn('发送传输 ICE 连接失败，尝试重启...');
            transport
              .restartIce()
              .then(() => console.log('发送传输 ICE 重启成功'))
              .catch((err) => console.error('发送传输 ICE 重启失败:', err));
          }
        });

        transport.on(
          'produce',
          ({ kind, rtpParameters }, callback, errback) => {
            console.log(`发送传输 produce 事件: ${kind}`);
            sendMessage({
              type: SignalType.Produce,
              data: {
                transportId: transport.id,
                kind,
                rtpParameters,
              },
            });

            // 保存回调函数，等待服务器确认
            (transport as any)._produceCallback = callback;
          },
        );

        sendTransportRef.current = transport;
        console.log('发送传输已创建');

        // 创建接收传输
        sendMessage({
          type: SignalType.CreateTransport,
          data: { direction: 'recv' },
        });
      } else if (direction === 'recv') {
        console.log('创建接收传输...');
        const transport = device.createRecvTransport({
          id,
          iceParameters,
          iceCandidates,
          dtlsParameters,
          iceServers,
        });

        transport.on('connect', ({ dtlsParameters }, callback, errback) => {
          console.log('接收传输 connect 事件');
          sendMessage({
            type: SignalType.ConnectTransport,
            data: {
              transportId: transport.id,
              dtlsParameters,
              direction: 'recv',
            },
          });

          // 保存回调函数，等待服务器确认
          (transport as any)._connectCallback = callback;
        });

        // 监听 ICE 连接状态变化
        transport.on('connectionstatechange', (state) => {
          console.log(`接收传输连接状态变为: ${state}`);

          // 当 ICE 连接失败时，尝试重启 ICE
          if (state === 'failed') {
            console.warn('接收传输 ICE 连接失败，尝试重启...');
            transport
              .restartIce()
              .then(() => console.log('接收传输 ICE 重启成功'))
              .catch((err) => console.error('接收传输 ICE 重启失败:', err));
          }
        });

        recvTransportRef.current = transport;
        if (!producingRef.current) {
          startProducing();
        }
        console.log('接收传输已创建');
      }
    } catch (error) {
      console.error(`创建${direction}传输失败:`, error);
      setIsLoading(false);
    }
  };

  // 处理传输连接响应
  const handleTransportConnected = (message: any) => {
    const { direction } = message.data;

    if (direction === 'send') {
      const transport = sendTransportRef.current;
      if (transport && (transport as any)._connectCallback) {
        console.log('调用发送传输 connect 回调');
        (transport as any)._connectCallback();
        delete (transport as any)._connectCallback;

        // 如果还没有开始生产，则开始生产媒体流
        if (!producingRef.current) {
          startProducing();
        }
      }
    } else if (direction === 'recv') {
      const transport = recvTransportRef.current;
      if (transport && (transport as any)._connectCallback) {
        console.log('调用接收传输 connect 回调');
        (transport as any)._connectCallback();
        delete (transport as any)._connectCallback;

        // 获取现有的生产者列表
        setTimeout(() => {
          sendMessage({ type: SignalType.GetProducers });
          // 设置加载状态为false，表示已完成初始化
          setIsLoading(false);
        }, 1000);
      }
    }
  };

  // 开始生产媒体流
  const startProducing = async () => {
    console.log('开始生成媒体流');
    if (producingRef.current) {
      console.log('已经在生产媒体流，跳过');
      return;
    }

    console.log('开始生产媒体流...');
    producingRef.current = true;

    const transport = sendTransportRef.current;
    if (!transport) {
      console.error('发送传输未创建');
      setIsLoading(false);
      return;
    }

    if (!localStreamRef.current) {
      console.error('本地媒体流未获取');
      setIsLoading(false);
      return;
    }

    try {
      // 生产视频
      const videoTrack = localStreamRef.current.getVideoTracks()[0];
      if (videoTrack) {
        console.log('生产视频轨道:', videoTrack.label);
        const videoProducer = await transport.produce({ track: videoTrack });
        producersRef.current.set('video', videoProducer);
        console.log('视频生产者已创建:', videoProducer.id);
      }

      // 生产音频
      const audioTrack = localStreamRef.current.getAudioTracks()[0];
      if (audioTrack) {
        console.log('生产音频轨道:', audioTrack.label);
        const audioProducer = await transport.produce({ track: audioTrack });
        producersRef.current.set('audio', audioProducer);
        console.log('音频生产者已创建:', audioProducer.id);
      }
    } catch (error) {
      console.error('生产媒体流失败:', error);
      producingRef.current = false;
      setIsLoading(false);
    }
  };

  // 处理生产完成响应
  const handleProduced = (message: any) => {
    const transport = sendTransportRef.current;
    if (!transport || !(transport as any)._produceCallback) {
      return;
    }

    console.log('调用 produce 回调, ID:', message.data.id);
    (transport as any)._produceCallback({ id: message.data.id });
    delete (transport as any)._produceCallback;
  };

  // 处理生产者列表响应
  const handleProducersList = (message: any) => {
    const { producers } = message.data;
    if (!producers || producers.length === 0) {
      console.log('没有其他客户端的生产者');
      return;
    }

    console.log('收到生产者列表:', producers);

    // 订阅所有生产者
    producers.forEach((producer: any) => {
      subscribeToProducer(producer);
    });
  };

  // 处理新生产者通知
  const handleNewProducer = (message: any) => {
    console.log('收到新生产者通知:', message.data);
    subscribeToProducer(message.data);
  };

  // 订阅生产者
  const subscribeToProducer = (producerInfo: any) => {
    const { producerId, producerClientId, kind } = producerInfo;

    // 如果消费者是自己的，则无需订阅
    if (producerClientId === clientId) {
      console.log(`消费者 ${producerClientId} 是自己，跳过`);
      return;
    }

    // 检查是否已经订阅了该生产者
    if (consumersRef.current.has(producerId)) {
      console.log(`已订阅生产者 ${producerId}，跳过`);
      return;
    }

    const transport = recvTransportRef.current;
    if (!transport) {
      console.error('接收传输未创建，无法订阅');
      return;
    }

    console.log(
      `订阅生产者 ${producerId} (${kind}) 来自客户端 ${producerClientId}`,
    );
    sendMessage({
      type: SignalType.Subscribe,
      data: {
        producerId,
        transportId: transport.id,
      },
    });
  };

  // 处理订阅完成响应
  const handleSubscribed = async (message: any) => {
    const { id, producerId, kind, rtpParameters, producerClientId } =
      message.data;

    const transport = recvTransportRef.current;
    if (!transport) {
      return;
    }

    try {
      console.log(`消费 ${kind} 流，生产者ID: ${producerId}`);
      const consumer = await transport.consume({
        id,
        producerId,
        kind,
        rtpParameters,
      });

      // 保存消费者
      consumersRef.current.set(producerId, consumer);

      // 创建媒体流（无论是视频还是音频）
      const stream = new MediaStream([consumer.track]);

      if (kind === 'video') {
        // 处理视频流
        setRemoteStreams((prev) => {
          const newStreams = new Map(prev);
          newStreams.set(producerId, stream);
          return newStreams;
        });

        console.log(
          `添加远程视频流，生产者ID: ${producerId}, 客户端ID: ${producerClientId}`,
        );
      } else if (kind === 'audio') {
        // 处理音频流
        setRemoteAudioStreams((prev) => {
          const newStreams = new Map(prev);
          newStreams.set(producerId, stream);
          return newStreams;
        });

        // 创建隐藏的音频元素来播放音频
        const audioElement = document.createElement('audio');
        audioElement.srcObject = stream;
        audioElement.autoplay = true;
        audioElement.playsInline = true;
        audioElement.volume = 1.0;
        audioElement.setAttribute('data-producer-id', producerId);

        // 将音频元素添加到DOM中（隐藏）
        audioElement.style.display = 'none';
        document.body.appendChild(audioElement);

        // 播放音频
        audioElement.play().catch((e) => {
          console.error('播放远程音频失败:', e);
        });

        console.log(
          `添加远程音频流，生产者ID: ${producerId}, 客户端ID: ${producerClientId}`,
        );
      }

      // 确保消费者恢复接收媒体
      await consumer.resume();

      console.log(`消费者已恢复接收媒体，ID: ${consumer.id}, 类型: ${kind}`);
    } catch (error) {
      console.error('消费媒体流失败:', error);
    }
  };

  // 处理生产者关闭通知
  const handleProducerClosed = (message: any) => {
    const { producerId } = message.data;

    // 移除消费者
    if (consumersRef.current.has(producerId)) {
      const consumer = consumersRef.current.get(producerId);
      consumer.close();
      consumersRef.current.delete(producerId);
    }

    // 移除远程视频流
    setRemoteStreams((prev) => {
      const newStreams = new Map(prev);
      newStreams.delete(producerId);
      return newStreams;
    });

    // 移除远程音频流
    setRemoteAudioStreams((prev) => {
      const newStreams = new Map(prev);
      newStreams.delete(producerId);
      return newStreams;
    });

    // 查找并移除对应的音频元素
    const audioElements = document.querySelectorAll(
      'audio[data-producer-id="' + producerId + '"]',
    );
    audioElements.forEach((element) => {
      element.remove();
    });

    console.log(`生产者 ${producerId} 已关闭`);
  };

  // 初始化本地媒体流
  const initLocalStream = async () => {
    try {
      console.log('获取本地媒体流...');
      const stream = await getMediaStream();
      console.log('ss', stream, localVideoRef.current);
      if (stream) {
        // 立即将流设置到视频元素
        if (localVideoRef.current) {
          localVideoRef.current.srcObject = stream;
          // 确保视频立即播放
          localVideoRef.current.play().catch((e) => {
            console.error('播放本地视频失败:', e);
          });
        }

        localStreamRef.current = stream;

        console.log(
          '本地媒体流已获取:',
          `视频轨道: ${stream.getVideoTracks().length > 0 ? '有' : '无'}, ` +
            `音频轨道: ${stream.getAudioTracks().length > 0 ? '有' : '无'}`,
        );

        return stream;
      } else {
        console.error('获取媒体流失败');
        setIsLoading(false);
        return null;
      }
    } catch (error) {
      console.error('获取本地媒体流失败:', error);
      setIsLoading(false);
      return null;
    }
  };

  // 清理资源
  const cleanupResources = () => {
    console.log('清理资源...');

    // 清理心跳相关计时器
    if (heartbeatIntervalRef.current) {
      clearInterval(heartbeatIntervalRef.current);
      heartbeatIntervalRef.current = null;
    }

    if (heartbeatTimeoutRef.current) {
      clearTimeout(heartbeatTimeoutRef.current);
      heartbeatTimeoutRef.current = null;
    }

    // 关闭所有生产者
    producersRef.current.forEach((producer) => {
      producer.close();
    });
    producersRef.current.clear();

    // 关闭所有消费者
    consumersRef.current.forEach((consumer) => {
      consumer.close();
    });
    consumersRef.current.clear();

    // 关闭传输
    if (sendTransportRef.current) {
      sendTransportRef.current.close();
      sendTransportRef.current = null;
    }

    if (recvTransportRef.current) {
      recvTransportRef.current.close();
      recvTransportRef.current = null;
    }

    // 关闭 WebSocket
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }

    // 停止本地媒体流
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => track.stop());
      localStreamRef.current = null;
    }

    // 清理所有音频元素
    const audioElements = document.querySelectorAll(
      'audio[style*="display: none"]',
    );
    audioElements.forEach((element) => {
      element.remove();
    });

    // 重置状态
    setConnected(false);
    setClientId('');
    setRemoteStreams(new Map());
    setRemoteAudioStreams(new Map());
    producingRef.current = false;
    deviceRef.current = null;
    setIsJoined(false);
    setIsLoading(false);
  };

  // 进入聊天室
  const joinChatRoom = async () => {
    if (isJoined || isLoading) return;

    setIsLoading(true);
    setIsJoined(true);

    try {
      console.log('开始加入聊天室...');

      // 1. 初始化本地媒体流
      const stream = await initLocalStream();

      if (!stream) {
        console.error('无法获取媒体流，无法加入聊天室');
        setIsLoading(false);
        return;
      }

      console.log('本地媒体流已获取，准备初始化WebSocket连接');

      // 2. 初始化WebSocket连接
      initWebSocket();

      // 添加调试信息
      console.log('已加入聊天室，等待WebSocket连接和媒体传输初始化...');
    } catch (error) {
      console.error('加入聊天室失败:', error);
      setIsLoading(false);
    }
  };

  // 组件卸载时清理资源
  useEffect(() => {
    return () => {
      console.log('组件卸载，清理资源...');
      cleanupResources();
    };
  }, []);

  // 渲染远程视频
  const renderRemoteVideos = () => {
    if (remoteStreams.size === 0) {
      return (
        <Typography variant="body1" color="text.secondary">
          没有远程视频流，等待其他用户加入...
        </Typography>
      );
    }

    return Array.from(remoteStreams.entries()).map(([producerId, stream]) => (
      <Box
        key={producerId}
        sx={{
          border: '1px solid #ccc',
          borderRadius: 1,
          overflow: 'hidden',
          width: 240,
          height: 180,
          position: 'relative',
        }}
      >
        <video
          ref={(el) => {
            if (el) {
              el.srcObject = stream;
              el.play().catch((e) => console.error('播放远程视频失败:', e));
              remoteVideosRef.current.set(producerId, el);
            }
          }}
          autoPlay
          playsInline
          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
        />
      </Box>
    ));
  };

  return (
    <Box sx={{ p: 2 }}>
      <Typography variant="h5" gutterBottom>
        MediaSoup SFU 简易演示
      </Typography>

      {!isJoined ? (
        <Box sx={{ textAlign: 'center', my: 4 }}>
          <Button
            variant="contained"
            color="primary"
            size="large"
            onClick={joinChatRoom}
            disabled={isLoading}
          >
            {isLoading ? '正在加入...' : '进入聊天室'}
          </Button>
        </Box>
      ) : (
        <>
          <Typography variant="subtitle1" gutterBottom>
            {connected ? `已连接 (ID: ${clientId})` : '正在连接...'}
          </Typography>

          <Grid container spacing={2}>
            <Grid item xs={12} md={6}>
              <Typography variant="h6" gutterBottom>
                本地视频
              </Typography>
              <Box
                sx={{
                  border: '1px solid #ccc',
                  borderRadius: 1,
                  overflow: 'hidden',
                  height: 300,
                  width: '100%',
                  bgcolor: 'black',
                }}
              >
                <video
                  controls
                  ref={localVideoRef}
                  autoPlay
                  playsInline
                  muted
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
              </Box>

              <Box sx={{ mt: 2 }}>
                <Typography variant="body2" gutterBottom>
                  连接状态: {connected ? '已连接' : '未连接'}
                </Typography>
                {/* <Typography variant="body2" gutterBottom>
                  客户端ID: {clientId || '未分配'}
                </Typography>
                <Typography variant="body2" gutterBottom>
                  生产者数量: {producersRef.current.size}
                </Typography>
                <Typography variant="body2" gutterBottom>
                  消费者数量: {consumersRef.current.size}
                </Typography>
                <Typography variant="body2" gutterBottom>
                  远程音频流: {remoteAudioStreams.size}
                </Typography> */}
              </Box>
            </Grid>

            <Grid item xs={12} md={6}>
              <Typography variant="h6" gutterBottom>
                远程视频 ({remoteStreams.size}) | 远程音频 (
                {remoteAudioStreams.size})
              </Typography>
              <Box
                sx={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: 2,
                  minHeight: 180,
                  bgcolor: '#f5f5f5',
                  p: 2,
                  borderRadius: 1,
                }}
              >
                {renderRemoteVideos()}
              </Box>

              <Button
                variant="outlined"
                color="primary"
                sx={{ mt: 2 }}
                onClick={() => {
                  console.log('手动请求生产者列表');
                  sendMessage({ type: SignalType.GetProducers });
                }}
              >
                刷新远程视频
              </Button>
            </Grid>
          </Grid>
        </>
      )}
    </Box>
  );
};

export default Sfu;
