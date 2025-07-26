import { useEffect } from 'react';
import { useState } from 'react';

const downloadChunks: any[] = [];
let timer: any = 0;
const setters = new Set<any>();
let observer: any = null;

const uploadChunks: any[] = [];

export const addUplodChunk = (chunk) => {
  if (!observer) {
    return;
  }
  uploadChunks.push(chunk);
};

function monitResource() {
  if (observer) {
    return;
  }
  observer = new PerformanceObserver((list) => {
    list.getEntries().forEach((entry: any) => {
      downloadChunks.push(entry);
    });
  });

  // 观察资源加载
  observer.observe({ entryTypes: ['resource'] });

  function helper() {
    const downloadSize = downloadChunks.reduce((acc, curr) => {
      return (
        acc +
        (curr.transferSize || curr.encodedBodySize || curr.docodedBodySize || 0)
      );
    }, 0);
    const uploadSize = uploadChunks.reduce((acc, curr) => {
      return acc + (curr.transferSize || 0);
    }, 0);
    setters.forEach((setter) => {
      setter.setDownload(downloadSize);
      setter.setUpload(uploadSize);
    });
    downloadChunks.length = 0;
    uploadChunks.length = 0;
    timer = setTimeout(helper, 1000);
  }

  timer = setTimeout(() => {
    helper();
  }, 1000);
}

function stopMonitResource() {
  clearTimeout(timer);
  downloadChunks.length = 0;
  uploadChunks.length = 0;
  observer.disconnect();
  observer = null;
}

export function useMonitResource() {
  const [download, setDownload] = useState(0);
  const [upload, setUpload] = useState(0);
  useEffect(() => {
    if (setters.size === 0) {
      monitResource();
    }
    const st = {
      setDownload,
      setUpload,
    };
    setters.add(st);
    return () => {
      setters.delete(st);
      if (setters.size === 0) {
        stopMonitResource();
      }
    };
  }, []);

  return { download, upload };
}

function monitMemory() {
  if (!performance.memory) {
    return;
  }
  return performance.memory;
}

export function useMonitMemory() {
  const [memoryInfo, setMemoryInfo] = useState<
    | {
        usedJSHeapSize: number;
        totalJSHeapSize: number;
        jsHeapSizeLimit: number;
      }
    | undefined
  >();

  useEffect(() => {
    if (!monitMemory()) {
      return;
    }
    let interval = setInterval(() => {
      const info = monitMemory();
      if (!info) {
        return;
      }
      setMemoryInfo(info);
    }, 1000);
    return () => {
      clearInterval(interval);
    };
  }, []);

  return memoryInfo;
}
monitMemory();
