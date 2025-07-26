export const sandboxWorker = new Worker(
  new URL('./sandbox.js', import.meta.url),
);

sandboxWorker.postMessage('hi im main');
