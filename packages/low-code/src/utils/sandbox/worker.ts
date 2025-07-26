import { Sandbox } from '.';
import { generateShortId } from '../misc';
import { sandboxWorker } from '../worker';

class WorkerSandbox extends Sandbox {
  context;

  constructor(options = {}) {
    super(options);
  }

  public init(context: any) {
    this.context = context;
  }

  public exec(code: string) {
    const id = generateShortId('sandbox');
    console.log(this);
    if (this.options.mode === 'expression') {
      code = `return (${code})`;
    }
    sandboxWorker.postMessage({ id, code, context: { ...this.context } });
    let timeout;
    const timeoutPromise = new Promise((_, reject) => {
      timeout = setTimeout(() => {
        reject(`代码执行超时, ${code}`);
      }, this.options.timeout || 500);
    });
    const resultPromise = new Promise((resolve, reject) => {
      const handler = (e) => {
        const { id, result, error } = e.data;
        if (error) {
          reject(error);
        }
        resolve(result);

        sandboxWorker.removeEventListener('message', handler);
      };
      sandboxWorker.addEventListener('message', handler);
    });

    return Promise.race([timeoutPromise, resultPromise]).finally(() =>
      clearTimeout(timeout),
    );
  }
}

export default WorkerSandbox;
