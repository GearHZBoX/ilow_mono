import inquirer from 'inquirer';
import chalk from 'chalk';
import figlet from 'figlet';

// 欢迎界面
export const showWelcome = () => {
  console.log(
    chalk.green(
      figlet.textSync('ILOW', { horizontalLayout: 'full' })
    )
  );
};

// 问候用户
export const greetUser = async () => {
  showWelcome();
  
  const answers = await inquirer.prompt([
    {
      type: 'input',
      name: 'name',
      message: 'What is your name?',
      default: 'User'
    },
    {
      type: 'list',
      name: 'color',
      message: 'What is your favorite color?',
      choices: ['red', 'blue', 'green', 'yellow']
    }
  ]);

  console.log(
    chalk[answers.color](`Hello, ${answers.name}! Welcome to my CLI tool.`)
  );
};

// 显示乘法表
export const showTable = (options) => {
  const num = parseInt(options.number) || 5;
  
  console.log(chalk.blue.bold(`Multiplication table for ${num}:`));
  
  for (let i = 1; i <= 10; i++) {
    console.log(`${num} x ${i} = ${num * i}`);
  }
};