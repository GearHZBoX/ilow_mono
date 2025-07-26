import { Box } from '@mui/material';
import React from 'react';
import useGridStyle from '../../hooks/useGridStyle';
import { useRef } from 'react';
import { ComponentSchema, SchemaChange } from '../../type';
import { useDrop } from 'react-dnd';
import { DragItemType, EventType } from '../../constant';
import { getOffsetInRoot } from '../../misc';
import useDragStore from '../../drag/dragStore';
import useCanvasStore from '../../canvas/store';
import { collapseLayout, dropItem } from '../../canvas/utils';
import evtManager from '../../event';
import { useSchemaStore } from '../../schema';
import { compact } from 'lodash-es';
import { useEffect } from 'react';
import { getChildren } from '../../schema/utils';
import { map } from 'lodash-es';
import { useState } from 'react';
import useGlobalStore from '../../globalStore';
import { useTransition } from 'react';
import { useMemo } from 'react';

const Container = (props) => {
  const {
    schemaNode = {},
    children,
    display,
    _preview,
    columnCount,
    rowHeight,
    flexDirection,
    _isRoot,
    margin,
    padding,
  } = props;
  const rootRef = useRef<HTMLElement>(null);

  const isResizing = useCanvasStore((state) => state.isResizing);
  const isDragging = useDragStore((state) => state.isDragging);
  const [keyMetaDown, setKeyMetaDown] = useState(false);
  const platformMode = useGlobalStore((state) => state.mode);
  const scale = useCanvasStore((state) => state.scale);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (_preview || platformMode !== 'edit') {
      return;
    }
    const keyDownHandler = (e) => {
      if (e.key === 'Meta') {
        setKeyMetaDown(true);
      }
    };
    const keyUpHandler = (e) => {
      setKeyMetaDown(false);
    };
    const blurHandler = () => {
      setKeyMetaDown(false);
    };

    document.addEventListener('keydown', keyDownHandler);
    document.addEventListener('keyup', keyUpHandler);
    window.addEventListener('blur', blurHandler);
    return () => {
      document.removeEventListener('keydown', keyDownHandler);
      document.removeEventListener('keyup', keyUpHandler);
      window.removeEventListener('blur', blurHandler);
    };
  }, [_preview, platformMode]);

  const gridStyles = useGridStyle(true, rootRef.current, {
    columnCount,
    rowHeight,
  });
  // console.log(gridStyles);
  const visibleGridStyles = {
    ...gridStyles,
    backgroundImage: `
          linear-gradient(to right, var(--canvas-gridline) 1px, transparent 1px),
          linear-gradient(to bottom, var(--canvas-gridline) 1px, transparent 1px)`,
  };

  if (
    (!isResizing && !isDragging && !keyMetaDown) ||
    display !== 'grid' ||
    _preview
  ) {
    visibleGridStyles.visibility = 'hidden';
  }

  const dragItem = useDragStore((state) => state.dragItem);
  const isDraggingSelf = dragItem?.id === schemaNode.id;

  let drop;
  if (window.__MODE__ === 'edit') {
    const [collect, _drop] = useDrop(
      () => ({
        accept: DragItemType.COMPONENT,
        hover: function (item: any, monitor) {
          if (item.id === schemaNode.id) {
            return;
          }
          if (!monitor.isOver({ shallow: true })) {
            return;
          }
          useCanvasStore.setState({ previewScope: schemaNode.id });
          // console.log('container hover', monitor.isOver({ shallow: true }));
          const initialOffset = monitor.getInitialClientOffset();
          const sourceOffset = monitor.getInitialSourceClientOffset();
          const containerRoot = rootRef.current;
          if (!initialOffset || !sourceOffset || !containerRoot) {
            return;
          }
          // 计算鼠标在拖拽图层上的相对位置
          const relativeX = initialOffset.x - sourceOffset.x;
          const relativeY = initialOffset.y - sourceOffset.y;
          const clientOffset = monitor.getClientOffset();

          if (!clientOffset) {
            return;
          }
          const gridItemWidth =
            (containerRoot.offsetWidth / columnCount) * scale;

          const coordi = getOffsetInRoot(
            {
              x: Math.round(clientOffset.x - relativeX),
              y: Math.round(clientOffset.y - relativeY),
            },
            containerRoot,
          );
          const finalCoordi = {
            x: Math.min(
              Math.max(coordi.x, 0),
              containerRoot.offsetWidth - item.layout.width * gridItemWidth,
            ),
            y: Math.max(coordi.y, 0),
          };

          useDragStore.getState().setCoordi(finalCoordi);
          // 记录栅格布局
          let grid: any = {
            x: Math.round(finalCoordi.x / gridItemWidth) + 1,
            y: Math.round(finalCoordi.y / (rowHeight * scale)) + 1,
          };
          // 处理溢出画布左边的部分,实现挤压效果
          if (coordi.x < 0) {
            grid.width = Math.max(
              item.layout.width -
                Math.round(Math.abs(coordi.x / gridItemWidth)),
              1,
            );
          }
          // 处理溢出画布右边的部分,实现挤压效果
          const overflowRightWidth =
            coordi.x +
            item.layout.width * gridItemWidth -
            gridItemWidth * columnCount;
          const overflowRightColumn = Math.round(
            overflowRightWidth / gridItemWidth,
          );
          if (overflowRightColumn > 0) {
            const overColumnCount = Math.min(
              item.layout.width - 1,
              overflowRightColumn,
            );
            grid.width = item.layout.width - overColumnCount;
            grid.x += overColumnCount;
          }

          let nextLayout = {
            ...item.layout,
            ...grid,
          };

          const lastLayout = useCanvasStore.getState().previewLayout;
          const previewScope = useCanvasStore.getState().previewScope;
          const [finalLayout] = collapseLayout(
            nextLayout,
            lastLayout,
            previewScope,
          );
          useCanvasStore.getState().setPreviewLayout(finalLayout);
          useCanvasStore.setState({ previewScope: schemaNode.id });

          evtManager.emit(EventType.DRAGGING, {
            item,
            coordi,
            clientOffset,
            on: schemaNode.id,
          });
        },
        canDrop(item, monitor) {
          // console.log('container canDrop', item)
          return (
            !useCanvasStore.getState().inserting &&
            monitor.isOver({ shallow: true }) &&
            item.id !== schemaNode.id
          );
        },
        drop: (item: any, monitor) => {
          if (monitor.getItemType() !== DragItemType.COMPONENT) {
            console.error('wrong type', item);
          }
          if (!item.type) {
            console.error('dropItem type required');
            return;
          }
          const { previewLayout } = useCanvasStore.getState();
          const [, changes] = collapseLayout(
            previewLayout,
            previewLayout,
            schemaNode.id,
          );
          dropItem(item, schemaNode.id, changes);
        },
      }),
      [columnCount, rowHeight, schemaNode.id, scale],
    );
    drop = _drop;
  }

  // 列数变小后，有的子元素溢出，这里调整一下
  useEffect(() => {
    const children = getChildren(schemaNode.id);
    const changes: SchemaChange[] = compact(
      map(children, (child) => {
        if (
          child.layout.x > columnCount ||
          child.layout.x + child.layout.width > columnCount + 1
        ) {
          return {
            target: child.id,
            type: 'update',
            payload: {
              layout: {
                ...child.layout,
                x: Math.min(columnCount, child.layout.x),
                width: Math.min(
                  columnCount + 1 - child.layout.x,
                  child.layout.width,
                ),
              },
            },
          } as SchemaChange;
        }
      }),
    );
    useSchemaStore.getState().applyChanges(changes);
  }, [columnCount, schemaNode.id]);

  return (
    <Box
      sx={{
        margin,
      }}
    >
      <Box
        ref={rootRef}
        // height={'100%'}
        position={'relative'}
        className="drop-area-container"
        id={`drop-area-container-${schemaNode.id}`}
        bgcolor={'var(--bg-0)'}
        // boxShadow={'2px 2px 5px #cccccc'}
        border={_isRoot ? '' : '1px solid var(--border-1)'}
        padding={padding}
      >
        <Box
          ref={!isDraggingSelf ? (drop as any) : null}
          style={{
            height: '100%',
            ...gridStyles,
            position: 'relative',
            ...(schemaNode.style || {}),
            display,
            flexDirection,
          }}
          sx={{
            zIndex: 7,
            '&>*': {
              flex: 1,
            },
          }}
          className="drop-area"
          id={`drop-area-${schemaNode.id}`}
        >
          {children}
        </Box>
        <Box
          sx={{
            ...visibleGridStyles,
            pointerEvents: 'none',
          }}
          className="grid-display-area-visible"
          height={'100%'}
          width={'100%'}
          position={'absolute'}
          zIndex={5}
          top={0}
          left={0}
        ></Box>
        <Box
          sx={{
            ...gridStyles,
            pointerEvents: 'none',
          }}
          className="grid-display-area"
          id={`grid-display-area-${schemaNode.id}`}
          height={'100%'}
          width={'100%'}
          position={'absolute'}
          zIndex={10}
          top={0}
          left={0}
        >
          {/* 预览组件 portal */}
        </Box>
      </Box>
    </Box>
  );
};

const schema: ComponentSchema = {
  type: 'container',
  name: '容器',
  attributes: [
    {
      name: '布局',
      key: 'display',
      defaultValue: 'grid',
      widget: 'buttons',
      accept: 'string',
      category: 'appearance',
      widgetProps: {
        options: [
          {
            value: 'grid',
            label: '栅格',
          },
          {
            value: 'flex',
            label: '弹性',
          },
        ],
      },
    },
    {
      name: '列数',
      key: 'columnCount',
      defaultValue: 5,
      widget: 'input',
      accept: 'number',
      hidden: (state) => state.display !== 'grid',
      category: 'appearance',
      widgetProps: {
        type: 'number',
        inputProps: {
          min: 1,
          max: 20,
        },
      },
    },
    {
      name: '行高',
      key: 'rowHeight',
      defaultValue: 10,
      widget: 'input',
      hidden: (state) => state.display !== 'grid',
      accept: 'number',
      category: 'appearance',
      widgetProps: {
        type: 'number',
        inputProps: {
          min: 5,
        },
      },
    },
    {
      name: '弹性方向',
      key: 'flexDirection',
      defaultValue: 'row',
      widget: 'buttons',
      accept: 'string',
      category: 'appearance',
      hidden: (states) => states.display !== 'flex',
      widgetProps: {
        options: [
          {
            value: 'row',
            label: '→',
          },
          {
            value: 'column',
            label: '↓',
          },
        ],
      },
    },
  ],
  layout: {
    height: 20,
    width: 3,
  },
};

Object.assign(Container, { schema });

export default Container;
