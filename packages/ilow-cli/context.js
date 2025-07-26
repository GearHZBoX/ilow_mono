import chalk from "chalk";
import figlet from "figlet";

function generateContext() {
  return {
    chalk,
    figlet,
  }
}

const cliContext = generateContext();
export default cliContext;