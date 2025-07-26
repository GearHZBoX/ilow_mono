import React from 'react';
import { useSchemaStore } from '../schema';
import { TravisRender, travisRender } from './render';
import styles from './index.css';
import useDragStore from '../drag/dragStore';
import pluginCenter from './plugins';
import useGlobalStore from '../globalStore';
import { Box } from '@mui/material';
import { withErrorBoundary } from '../components/wrappers';
import useCanvasStore from './store';
import { useRef } from 'react';
import { useEffect } from 'react';

const CanvasContent = () => {
  const schema = useSchemaStore((state) => state.schema);
  const plainSchema = useSchemaStore((state) => state.plainSchema);
  const isDragging = useDragStore((state) => state.isDragging);

  const renderStart = performance.now();
  useEffect(() => {
    const totalCost = performance.now() - renderStart;
    requestIdleCallback(() => {
      console.log('Canvas update cost', totalCost.toFixed(2), 'ms');
    });
  });

  // const deferedSchema = useDeferredValue(schema);

  return <TravisRender schemaNode={schema} />;
};

const Canvas = () => {
  const mode = useGlobalStore((state) => state.mode);
  // const isDragging = useDragStore((state) => state.isDragging);
  const scale = useCanvasStore((state) => state.scale);
  const viewPort = useCanvasStore((state) => state.viewPort);
  const contentPos = useCanvasStore((state) => state.contentPos);
  const containerInnerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    contentPos.width = containerInnerRef.current?.offsetWidth;
    contentPos.height = containerInnerRef.current?.offsetHeight;
    useCanvasStore.setState({ contentPos: { ...contentPos } });
  }, []);

  return (
    <Box
      sx={{
        position: 'relative',
      }}
    >
      <Box
        id={'canvas-container'}
        className={styles['canvas-container']}
        onClick={(e) => {
          useCanvasStore.setState({ selected: '' });
        }}
        sx={{
          p: __MODE__ === 'edit' ? '24px' : 0,
          border: __MODE__ === 'edit' ? '1px solid var(--border-1)' : 'none',
        }}
      >
        <Box
          id={'canvas-view-port'}
          sx={{
            willChange: 'transform',
            transform: `translateX(${viewPort.x}px) translateY(${viewPort.y}px)`,
          }}
        >
          <Box
            id="canvas-container-inner"
            className={styles['canvas-container-inner']}
            ref={containerInnerRef}
            sx={{
              willChange: 'transform',
              transform: `translateX(${contentPos.x}px) translateY(${contentPos.y}px) scale(${scale})`,
              width: __MODE__ === 'edit' ? contentPos.width || 'unset' : '100%',
              height:
                __MODE__ === 'edit' ? contentPos.height || 'unset' : '100%',
            }}
          >
            <Box
              bgcolor={'var(--bg-0)'}
              height={'100%'}
              id="canvas-content-root"
              className={styles['canvas-content-root']}
              sx={{
                '&>*': {
                  height: '100%',
                },
              }}
            >
              <CanvasContent />
            </Box>
          </Box>
        </Box>
        {mode === 'edit'
          ? pluginCenter.plugins.map((plugin, index) => (
              <plugin.Component key={index} />
            ))
          : null}
      </Box>
    </Box>
  );
};

export default withErrorBoundary(Canvas);
