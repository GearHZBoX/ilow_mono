import { useEffect } from 'react';
import { useState } from 'react';
import { getOriginalSize } from '../../utils/common';
import { pick } from 'lodash-es';

const useCanvasRect = (dom?: HTMLElement) => {
  const [layout, setLayout] = useState<DOMRect>();

  useEffect(() => {
    const canvasRootElement = dom;
    if (!canvasRootElement) {
      return;
    }
    setLayout(canvasRootElement.getBoundingClientRect()!);

    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.target === canvasRootElement) {
          const canvasRootRect = canvasRootElement.getBoundingClientRect();
          const originSize = getOriginalSize(canvasRootElement);
          setLayout({
            x: canvasRootRect.x,
            y: canvasRootRect.y,
            bottom: canvasRootRect.bottom,
            left: canvasRootRect.left,
            right: canvasRootRect.right,
            top: canvasRootRect.top,
            width: originSize.width,
            height: originSize.height,
            toJSON: () => '',
          });
        }
      }
    });

    observer.observe(canvasRootElement);

    return () => {
      observer.disconnect();
    };
  }, [dom]);

  return layout;
};

export default useCanvasRect;
