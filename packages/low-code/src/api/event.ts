import base from './base';

export const recordEvent = (data) => {
  return base.post('recordEvent', data);
};
