import { CanvasPlugin, Message } from '../../type';
import AdaptivePluagin from './adaptive';
import TipLayerPlugin from './tipLayer';
import GridLayerPlugin from './gridLayer';
import ShortcutPlugin from './shortcut';
import CanvasResizePlugin from './canvasResize';
import MessageBus from '../../../utils/messageBus';

class PluginCenter {
  messageBus: MessageBus = new MessageBus({ log: true });

  plugins: any[] = [];

  register(plugin: CanvasPlugin) {
    // 订阅消息总线的函数，收集起来方便在卸载时自动释放
    const handers = plugin.beforeRegister?.(this.messageBus);
    this.plugins.push({
      Component: () => plugin.render.bind(plugin)(),
      id: plugin.id,
      handers,
      plugin,
    });
  }

  // TODO
  unregister(plugin: CanvasPlugin) {}

  publishMessage(channel: string, message: Message) {
    return this.messageBus.publish(channel, message);
  }

  subscribe(channel: string, handler) {
    return this.messageBus.subscribe(channel, handler);
  }

  unsubscribe(channel: string, handler) {
    return this.messageBus.unsubscribe(channel, handler);
  }
}

const pluginCenter = new PluginCenter();

pluginCenter.register(new AdaptivePluagin());
pluginCenter.register(new TipLayerPlugin());
pluginCenter.register(new GridLayerPlugin());
pluginCenter.register(new ShortcutPlugin());
pluginCenter.register(new CanvasResizePlugin());

export default pluginCenter;
