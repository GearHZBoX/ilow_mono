import { Alert } from '@mui/material';
import { isObject, map, mapValues } from 'lodash-es';
import React from 'react';
import { useState, useEffect } from 'react';
import { useRef } from 'react';
import { Component, ErrorInfo } from 'react';

export const generateShortId = (prefix?: string) => {
  let idBody = Math.random().toString(36).substring(2, 8);
  if (prefix) {
    idBody = `${prefix}-${idBody}`;
  }
  return idBody;
};

export const safeStringifyJSON = (input: any, ...args: any[]) => {
  try {
    return JSON.stringify(input, ...args);
  } catch (error) {
    console.error('json stringify error', error);
    return '{}';
  }
};

export const safeParseJSON = (input: any, ...args: any[]) => {
  try {
    return JSON.parse(input, ...args);
  } catch (error) {
    console.error('json parse error', error);
    return {};
  }
};

/**
 * 递归映射对象与数组，在值为基础类型或函数时触发mapper
 * @param obj
 * @param mapper
 * @returns
 */
export function deepMap(obj, mapper, path: any[] = []) {
  const mapFn: any = Array.isArray(obj) ? map : mapValues;
  return mapFn(obj, (value, key) => {
    const newPath = [...path, key];
    if (isObject(value) && typeof value !== 'function') {
      return deepMap(value, mapper, newPath);
    }
    return mapper(value, key, newPath);
  });
}

export function runMicroTask(callback) {
  return Promise.resolve().then(callback);
}

export function getOriginalSize(element) {
  // 获取当前元素的变换矩阵
  const style = window.getComputedStyle(element);
  const transform =
    style.transform || style.webkitTransform || style.mozTransform;

  // 如果没有transform或者不包含scale，直接返回当前尺寸
  if (!transform || transform === 'none') {
    return {
      width: element.offsetWidth,
      height: element.offsetHeight,
    };
  }

  // 解析transform矩阵获取scale值
  const matrix = new DOMMatrix(transform);
  const scaleX = matrix.a;
  const scaleY = matrix.d;

  // 计算原始尺寸
  const rect = element.getBoundingClientRect();
  const originalWidth = rect.width / scaleX;
  const originalHeight = rect.height / scaleY;

  return {
    width: originalWidth,
    height: originalHeight,
  };
}

export function openFullscreen(element) {
  if (element.requestFullscreen) {
    element.requestFullscreen();
  } else if (element.webkitRequestFullscreen) {
    /* Safari */
    element.webkitRequestFullscreen();
  } else if (element.msRequestFullscreen) {
    /* IE11 */
    element.msRequestFullscreen();
  }
}

// 退出全屏
export function closeFullscreen() {
  if (document.exitFullscreen) {
    document.exitFullscreen();
  } else if (document.webkitExitFullscreen) {
    /* Safari */
    document.webkitExitFullscreen();
  } else if (document.msExitFullscreen) {
    /* IE11 */
    document.msExitFullscreen();
  }
}

export const getReadableBytes = (size: number) => {
  const units = ['B', 'KB', 'MB', 'GB', 'TB', 'PB', 'EB', 'ZB', 'YB'];
  let formattedSize = size;
  let i = 0;
  for (; i < units.length; i++) {
    const r = formattedSize / 1024;
    if (r >= 1) {
      formattedSize = r;
    } else {
      break;
    }
  }
  return `${formattedSize.toFixed(1)}${units[i]}`;
};

export class ErrorBoundary extends Component<any> {
  state = {
    hasError: false,
    error: null,
    errorInfo: null,
  };

  static getDerivedStateFromError(error) {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error(error, errorInfo);
    this.setState({ error, errorInfo });
  }

  componentDidUpdate(
    prevProps: Readonly<any>,
    prevState: Readonly<{}>,
    snapshot?: any,
  ): void {
    if (prevProps.children !== this.props.children) {
      this.setState({ hasError: false, error: null, errorInfo: null });
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <Alert severity="error" icon={false}>
          渲染失败 {this.state.error?.message || ''}
        </Alert>
      );
    }

    return this.props.children;
  }
}

/**
 *
 * @param Component
 * @param dep example useCanvasStore(state => state.selected);
 * @returns
 */
export const withErrorBoundary = (Component, dep?: any) => {
  return (props) => {
    dep?.();
    return (
      <ErrorBoundary>
        <Component {...props} />
      </ErrorBoundary>
    );
  };
};

export function useElementInViewport(options) {
  const [isVisible, setIsVisible] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      setIsVisible(entry.isIntersecting);
    }, options);

    if (ref.current) {
      observer.observe(ref.current);
    }

    return () => {
      if (ref.current) {
        observer.unobserve(ref.current);
      }
    };
  }, [options]);

  return [ref, isVisible];
}

export async function getWebsocketData(data) {
  if (data instanceof Blob) {
    data = JSON.parse(await data.text());
  } else {
    data = JSON.parse(data);
  }

  return data;
}

export async function quickHash(str) {
  const encoder = new TextEncoder();
  const data = encoder.encode(str);
  const hashBuffer = await crypto.subtle.digest('SHA-1', data); // 非加密可用 SHA-1
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray
    .slice(0, 4)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function getDeviceId() {
  let deviceId = localStorage.getItem('deviceId');

  if (!deviceId) {
    // 使用Web Crypto API生成唯一ID
    const array = new Uint32Array(1);
    window.crypto.getRandomValues(array);
    deviceId = 'web_' + array[0].toString(16);

    localStorage.setItem('deviceId', deviceId);
  }

  return deviceId;
}
