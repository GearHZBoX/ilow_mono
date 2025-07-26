import base from './base';

export const queryUserInfo = () => {
  return base.get('userInfo');
};

export const logout = () => {
  return base.post('logout');
};

export const login = ({ username, pwd }) => {
  return base.post('login', { username, pwd });
};

export const register = ({ username, pwd }) => {
  return base.post('register', { username, pwd });
};
