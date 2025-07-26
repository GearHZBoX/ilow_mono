export abstract class Sandbox {
  protected options;
  constructor(options) {
    this.options = options;
  }
  public abstract init(context);
  public abstract exec(code: string);
  // public execInStrictMode(code: string) {
  //  return this.exec(`'use strict';\n${code}`);
  // }
}