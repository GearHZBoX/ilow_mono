import axios from 'axios';
import { addUplodChunk } from '../utils/performance';

const getBaseUrl = () => {
  if (window.location.host.includes('github.io')) {
    return 'http://47.109.16.158:3000/api';
  }
  if (
    process.env.NODE_ENV === 'development' ||
    process.env.NODE_ENV === 'dev'
  ) {
    return 'http://localhost:3000/api';
  }
  return '/api/';
};

const base = axios.create({
  baseURL: getBaseUrl(),
  timeout: 5000,
  withCredentials: true,
});

function calculateRequestBodySize(config) {
  if (!config.data) return 0;

  // FormData类型
  if (config.data instanceof FormData) {
    let size = 0;
    config.data.forEach((value, key) => {
      if (value instanceof File) {
        size += value.size;
      } else {
        size += new Blob([value]).size;
      }
    });
    return size;
  }

  // Blob/File类型
  if (config.data instanceof Blob) {
    return config.data.size;
  }

  // JSON或其他字符串数据
  if (typeof config.data === 'object') {
    return new Blob([JSON.stringify(config.data)]).size;
  }

  // 字符串数据
  return new Blob([String(config.data)]).size;
}

base.interceptors.request.use((request) => {
  const transferSize = calculateRequestBodySize(request);
  addUplodChunk({
    request,
    transferSize,
  });
  return request;
});

base.interceptors.response.use(
  (response) => {
    if (response.status < 200 && response.status >= 400) {
      return {
        statusCode: -1,
        statusMessage: `请求失败 ${response.status} ${response.statusText}`,
        data: response.data,
      };
    }
    return response.data;
  },
  (error) => {
    if (error.status !== 401) {
      console.error('请求错误', error);
    }
    return {
      statusCode: -2,
      statusMessage: `请求错误 ${error.message || ''}`,
      data: error,
    };
  },
);

export default base;
