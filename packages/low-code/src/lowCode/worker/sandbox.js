onmessage = (e) => {
  console.log('message from main', e);
  const { id, code, context = {} } = e.data;
  if (!id || !code) {
    postMessage({ error: 'no id or code' });
    return;
  }

  const fn = new Function('context', code);

  let timeoutId;
  const timeoutPromise = new Promise((_, reject) => {
    timeoutId = setTimeout(() => {
      reject(new Error('Execution timed out'));
    }, timeout);
  });

  const executionPromise = new Promise((resolve, reject) => {
    try {
      const result = fn(context);
      resolve(result);
    } catch (error) {
      reject(error);
    }
  });

  Promise.race([timeoutPromise, executionPromise])
    .then((result) => {
      postMessage({ id, result });
    })
    .catch((error) => {
      postMessage({ id, error });
    });
};
