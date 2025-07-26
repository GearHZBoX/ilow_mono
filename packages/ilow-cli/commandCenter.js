import tapable from 'tapable';
import context from './context.js';

export class CommandCenter {

  constructor(program) {
    this.program = program;
    context.hooks = this.hooks;
  }
  
  hooks = {
    beforeAll: new tapable.AsyncSeriesHook(['context']),
  }

  commands = [];

  plugins = [];

  usePlugins(plugins = []) {
    plugins.forEach(plugin => {
      plugin.apply(context);
      this.plugins.push(plugin);
    });
  }

  async useCommands(commands = []) {
    commands.forEach(cmd => {
      if (cmd.beforeAll) {
        this.hooks.beforeAll.tap(cmd.name, cmd.beforeAll);
      }
    })
    await this.hooks.beforeAll.promise(context);
    commands.forEach(command => {
      const cmd = this.program.command(command.name)
        .description(command.description);
        if (command.option) {
          cmd = cmd(option);
        }
        cmd.action(command.action.bind(command));
    })
  }
}

export default CommandCenter;