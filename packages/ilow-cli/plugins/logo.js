import { Plugin } from "./abstract.js";

class LogoPlugin extends Plugin {

  name = 'logo-plugin'

  apply(context) {
    context.hooks.beforeAll.tap(this.name, (context) => {
      console.log(
          context.chalk.green(
            context.figlet.textSync('ILOW', { horizontalLayout: 'full' })
          )
        );
    })
  }
}

export default LogoPlugin;