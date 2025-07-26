export class Command {
  name;

  description = '';

  options = '';

  beforeInstall() {}

  beforeRun() {}

  afterRun() {}

  action(options) {
    console.log('command', this.name, 'receive options', options);
  };
}