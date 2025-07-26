#!/usr/bin/env node

import { program } from 'commander';
import CommandCenter from './commandCenter.js';
import commands from './commands/index.js';
import plugins from './plugins/index.js';

(async function() {

  const commandCenter = new CommandCenter(program);
  commandCenter.usePlugins(plugins);
  await commandCenter.useCommands(commands);
  program
  .version('0.0.1')
  .description('');

  program.parse(process.argv);
})()
  
