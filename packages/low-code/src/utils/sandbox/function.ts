import { Sandbox } from ".";

class FunctionSandBox extends Sandbox {
  private handler;
  private context
  constructor(options) {
    super(options);
  }

  public init(context: any) {

    const handler = (code: string) => {
      if (this.options.mode === 'expression') {
        code = `return (${code})`;
      }
      const fn = new Function('sandbox', `with(sandbox){ ${code} }`);
      return fn(context);
    }

    this.handler = handler;
    this.context = context;
  }

  public exec(code: string) {
    if (!this.handler) {
      console.error('sandbox is uninitial');
      return;
    }

    const returnValue = this.handler(code);
    return returnValue;
  }

  public safeExec(code: string) {
    if (!this.handler) {
      console.error('sandbox is uninitial');
      return;
    }
    try {
      return this.exec(code);
    } catch (error) {
      console.error('function sandbox error', error);
    }
  }
}

export default FunctionSandBox;