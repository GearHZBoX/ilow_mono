import { Root } from 'react-dom/client';

declare module '*.svg' {
  import React from 'react';
  const SVG: React.FC<React.SVGProps<SVGSVGElement>>;
  export default SVG;
}

declare module '*.png' {
  const url: string;
  export default url;
}

declare module '*.jpg' {
  const url: string;
  export default url;
}

declare module '*.glb' {
  const url: string;
  export default url;
}

declare var __MODE__: 'edit' | 'publish' | 'preview';

declare var __ROOT__: Root;

interface Performance {
  usedJSHeapSize: number;
  totalJSHeapSize: number;
  jsHeapSizeLimit: number;
}

type MyPartial<T> = {
  [P in keyof T]?: T[P];
};

type DeepPartial<T> = {
  [P in keyof T]?: T[P] extends object ? DeepPartial<T[P]> : T[P];
};

declare namespace IMessageBus {
  type Priority = 'sync' | 'high' | 'medium' | 'low' | 'idle' | 'default';

  interface Message {
    type: string;
    source: string;
    timestamp?: number;
    priority?: Priority;
    originalPriority?: Priority;
    expiresIn?: number;
    payload?: any;
    log?: boolean;
    channel?: string;
    hash?: string;
    callback?: () => void;
  }

  interface PriorityConfig {
    expiresIn: number;
  }
}

interface IRTCPeerConnection extends RTCPeerConnection {
  _abortCtl: AbortController;
}
