import { Message } from '../type';

export class MessageBus {
  log: boolean;

  constructor(props) {
    this.log = props?.log;
  }

  private channels: Record<string, Function[]> = {};

  publish(channel: string, message: Message) {
    this.log &&
      console.log('[global bus]', 'channel:', channel, 'message:', message);
    (this.channels[channel] || []).forEach((handler) => handler(message));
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
}

export default MessageBus;
