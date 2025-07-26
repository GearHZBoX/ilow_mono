import { quickHash } from './common';

const priorities: Record<IMessageBus.Priority, IMessageBus.PriorityConfig> = {
  sync: {
    expiresIn: 0,
  },
  high: {
    expiresIn: 100,
  },
  default: {
    expiresIn: 200,
  },
  medium: {
    expiresIn: 500,
  },
  low: {
    expiresIn: 1000,
  },
  idle: {
    expiresIn: 2000,
  },
};

export class MessageBus {
  log: boolean;
  isRunning: boolean = false;
  // 每轮循环分配给消息总线的事件切片 ms
  timeSlice: number = 5;
  scheduleTimer: any;
  messageQueue: IMessageBus.Message[] = [];

  constructor(props: any = {}) {
    this.log = props.log;
  }

  private channels: Record<string, Function[]> = {};

  async publish(channel: string, message: IMessageBus.Message) {
    message.timestamp = performance.timeOrigin + performance.now();
    const msgStr = JSON.stringify({ channel, message }, (key, value) => {
      if (key !== 'timestamp') {
        return value;
      }
      // 10ms 节流
      return Number((value / 100).toFixed(0));
    });
    const hashedMsg = await quickHash(msgStr);
    message.hash = hashedMsg;

    if (this.isDuplicate(message)) {
      console.log('[IMessageBus] throtte message for same hash');
      return;
    }

    const callback = () => {
      (this.channels[channel] || []).forEach((handler) => handler(message));
    };
    message.callback = callback;
    message.channel = channel;
    const { expiresIn, priority = 'default' } = message;
    const _expiresIn =
      typeof expiresIn === 'number'
        ? expiresIn
        : priorities[priority].expiresIn;
    message.expiresIn = _expiresIn;
    message.priority = priority;
    if (priority === 'sync') {
      (this.log || message.log) &&
        console.log(
          '[IMessageBus] sync message',
          'Channel:',
          message.channel,
          'Message:',
          message,
        );
      callback();
      return;
    }
    this.messageQueue.push(message);
    if (!this.isRunning) {
      this.run();
    }
  }

  run() {
    this.isRunning = true;
    this.check();
    const syncMessages = this.messageQueue.filter(
      (message) => message.priority === 'sync',
    );
    const syncStart = performance.now();
    for (const message of syncMessages) {
      if (typeof message.callback === 'function') {
        if (message.priority === 'idle') {
          requestIdleCallback(() => {
            message.callback?.();
          });
        } else {
          message.callback();
        }
        (this.log || message.log) &&
          console.log(
            '[IMessageBus] sync(timeout) message',
            'Channel:',
            message.channel,
            'Message:',
            message,
          );
      }
    }
    const syncDuration = performance.now() - syncStart;
    this.messageQueue = this.messageQueue.filter(
      (message) => message.priority !== 'sync',
    );
    if (!this.messageQueue.length) {
      this.isRunning = false;
      clearTimeout(this.scheduleTimer);
      cancelIdleCallback(this.scheduleTimer);
      return;
    }
    this.scheduleTimer = setTimeout(() => {
      // 开始执行回调的时间
      const startTime = performance.now();
      while (
        !this.shouldYield(startTime, syncDuration) &&
        this.messageQueue.length
      ) {
        const message = this.messageQueue.shift();
        if (typeof message?.callback === 'function') {
          if (message.priority === 'idle') {
            requestIdleCallback(() => {
              message.callback?.();
            });
          } else {
            message.callback();
          }
          (this.log || message.log) &&
            console.log(
              '[IMessageBus] scheduled message',
              'Channel:',
              message.channel,
              'Message:',
              message,
            );
        }
      }

      if (!this.messageQueue.length) {
        this.isRunning = false;
        clearTimeout(this.scheduleTimer);
        cancelIdleCallback(this.scheduleTimer);
        return;
      }

      this.run();
    });
  }

  shouldYield(startTime: number, syncDuration: number = 0) {
    return performance.now() - startTime >= this.timeSlice - syncDuration;
  }

  check() {
    const now = performance.timeOrigin + performance.now();
    this.messageQueue.forEach((message) => {
      const { timestamp, expiresIn } = message;
      const isExpired = timestamp! + expiresIn! <= now;
      if (isExpired) {
        message.originalPriority = message.priority;
        message.priority = 'sync';
      }
    });
  }

  subscribe(channel: string, handler: Function) {
    if (!this.channels[channel]) this.channels[channel] = [];
    this.channels[channel].push(handler);
    return () => this.unsubscribe(channel, handler);
  }

  unsubscribe(channel: string, handler: Function) {
    this.channels[channel] = (this.channels[channel] || []).filter(
      (h) => h !== handler,
    );
  }

  isDuplicate(message: IMessageBus.Message) {
    if (!message.hash) {
      return false;
    }
    return Boolean(
      this.messageQueue.find((queuedMsg) => queuedMsg.hash === message.hash),
    );
  }
}

export default MessageBus;

// performance test

function generateArr(length: number) {
  const arr: number[] = [];

  for (let i = 0; i < length; i++) {
    arr[i] = Math.round(Math.random() * 10000);
  }

  return arr;
}
const testBus = new MessageBus({ log: true });
testBus.subscribe('testChannel', () => {
  generateArr(10000).sort();
});
async function test() {
  setInterval(() => {
    let count = 0;
    while (count++ < 100) {
      testBus.publish('testChannel', {
        source: '',
        type: '',
        // priority: 'sync',
      });
    }
  }, 1000);
}

// test();
