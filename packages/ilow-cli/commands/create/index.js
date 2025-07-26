import { Command } from "../abstract.js";
import inquirer from "inquirer";
import { cp } from 'fs/promises';
import path from "path";
import { fileURLToPath } from 'url';
import { pkgManager, spawnAsync } from "../../utils.js";
import ora from 'ora';
import chalk from "chalk";

const templateConfig = {
  components: [{
    id: 'button',
    name: '按钮',
    path: './templates/components/Button',
  }]
}

export class CreateCommand extends Command {
  name = 'create';

  description = '创建物料'

  async action(options) {
    const answers = await inquirer.prompt([
      {
        type: 'list',
        name: 'target',
        message: '选择要创建的内容',
        default: '组件',
        choices: ['组件']
      },
      {
        type: 'list',
        name: 'template',
        message: '选择组件模板',
        default: '按钮',
        choices: ['按钮']
      }
    ]);

    if (answers.target === '组件') {
      await this.createComponent(answers.template);
    }
  }

  async createComponent(template) {
    const chosen = templateConfig.components.find(({ name }) => name === template);
    console.log("chosen", chosen, path.resolve(), fileURLToPath(import.meta.url));
    await cp(path.join(path.dirname(fileURLToPath(import.meta.url)), chosen.path), path.resolve(), { recursive: true, force: true });
    const spinner = ora('依赖安装中').start()
    await spawnAsync(pkgManager(), ['install'], {});
    spinner.stop()
    console.log(chalk.greenBright('●'), ' npm run dev');
  }


}