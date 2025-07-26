import React from 'react';
import ReactDOM from 'react-dom';
import { useStatesStore } from '../states';
import { useReducer } from 'react';
import { mountMethods, setForceUpdate } from '../action/methods';
import { Alert, ThemeProvider, Typography } from '@mui/material';
import { find, groupBy, mapValues } from 'lodash-es';
import { useMemo, useEffect, useCallback, useRef, CSSProperties } from 'react';
import { useDrop, useDrag, DragSourceMonitor } from 'react-dnd';
import { getEmptyImage } from 'react-dnd-html5-backend';
import { useShallow } from 'zustand/react/shallow';
import { useActionStore } from '../action';
import ContextMenu from '../builtIn/components/ContextMenu';
import useCanvasStore from '../canvas/store';
import {
  DragItemType,
  DragSourceType,
  LayoutType,
  SlotType,
  EventType,
  DragTargetType,
  MessageBusChannel,
  NOOP,
} from '../constant';
import useDragStore from '../drag/dragStore';
import evtManager from '../event';
import useGlobalStore from '../globalStore';
import { useShallowMemo } from '../hooks/common';
import useSchemaNode from '../hooks/useSchemaNode';
import {
  getSchemaByType,
  generateInitialState,
  generateComponentId,
  getSchemaById,
  getEventValue,
  getComponentSizeInCanvas,
  getBottomNode,
  getGridItemRowHeight,
  scrollIntoView,
} from '../misc';
import { useSchemaStore } from '../schema';
import useComponentStore from './store';
import styles from './index.css';
import { ReactEventHandler } from 'react';
import pluginCenter from '../canvas/plugins';
import { createPortal } from 'react-dom';
import { useState } from 'react';
import { themeConfig } from '../../theme';
import { CacheProvider } from '@emotion/react';
import createCache from '@emotion/cache';
import { Component } from 'react';
import { ErrorInfo } from 'react';
import { Box } from '@mui/material';
import { sanitizeUrl } from '@braintree/sanitize-url';
import { useDeferredValue } from 'react';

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
          渲染失败，具体原因请查看控制台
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

export const withXSSProtector = (Component) => {
  const sanitizeKeys = ['src', 'url', 'source', 'href'];
  return (props) => {
    const sanitizeProps = mapValues(props, (value, key) => {
      if (sanitizeKeys.includes(key) && typeof value === 'string') {
        return sanitizeUrl(value);
      }
      return value;
    });
    return <Component {...sanitizeProps} />;
  };
};

export const withShadowDom = (Component) => {
  return function (props) {
    const { schemaNode = {} } = props;
    const hostRef = useRef<HTMLDivElement>(null);

    const [_Component, setComponent] = useState<any>(null);
    const theme = useGlobalStore((state) => state.theme);
    useEffect(() => {
      if (!hostRef.current?.shadowRoot) {
        const shadowRoot = hostRef.current?.attachShadow({ mode: 'open' });
        const container = document.createElement('div');
        shadowRoot?.appendChild(container);

        const cache = createCache({
          key: 'css',
          prepend: true,
          container: container,
        });

        const cssString = find(
          window.__debugStyleElements__,
          (element) =>
            element.dataset['ctype']?.replace(/\-/g, '').toLowerCase() ===
            schemaNode.type?.toLowerCase(),
        )?.innerText;
        const Comp = (props) => {
          return (
            <>
              {createPortal(
                <CacheProvider value={cache}>
                  <style>{cssString}</style>
                  <Component {...props} />
                </CacheProvider>,
                container,
              )}
            </>
          );
        };

        setComponent(() => Comp);
      }

      return () => {};
    }, []);
    return (
      <div ref={hostRef}>{_Component ? <_Component {...props} /> : null}</div>
    );
  };
};

export const withManualFresh = (Component) => {
  return function (props) {
    const { schemaNode = {} } = props;
    const freshCtr = useSchemaStore(
      (state) => state.plainSchema[schemaNode.id]?.freshCtr,
    );
    return <Component {...props} key={freshCtr} />;
  };
};

export const eventSealWrapper = (Component) => {
  return function (props) {
    return (
      <div>
        <Component {...props} />
      </div>
    );
  };
};

export const interLayerWrapper = (Component) => {
  return function (props) {
    const { schemaNode = {} } = props;
    const onScroll: ReactEventHandler = useCallback((e) => {
      // 通知 tipLayer 刷新
      pluginCenter.publishMessage(MessageBusChannel.CANVAS_PLUGIN_UPDATE_UI, {
        source: 'component.interLayerWrapper',
        timestamp: performance.now(),
        type: 'flushUI',
      });
      useCanvasStore.setState({
        scrollTops: {
          ...useCanvasStore.getState().scrollTops,
          [schemaNode.id]: e.currentTarget.scrollTop,
        },
      });
    }, []);
    return (
      <div className={styles['component-wrapper']}>
        <Box
          className={styles['component-wrapper-innner']}
          id={`scroll-wrapper-${schemaNode.id}`}
          onScroll={onScroll}
          sx={{
            display: 'flex',
            '&>:first-of-type': {
              flex: 1,
            },
            width: '100%',
            height: '100%',
          }}
          style={{
            overflow: 'auto',
            // contain: 'strict',
            willChange: 'auto',
          }}
        >
          <Component {...props} />
        </Box>
      </div>
    );
  };
};

export const dropWrapper = (Component) => {
  return function (props) {
    const { schemaNode = {} } = props;
    const schema = useMemo(() => {
      return getSchemaByType(schemaNode.type);
    }, [schemaNode.type]);
    const { id } = schemaNode;
    const setInserting = useCanvasStore((state) => state.setInserting);
    const isDragging = useDragStore((state) => state.isDragging);
    const inserting = useCanvasStore((state) => state.inserting);

    const { isDragOver } = useSchemaNode(id);

    const [, drop] = useDrop(
      () => ({
        accept: DragItemType.COMPONENT,
        hover(item: any, monitor) {
          console.log('dropWrapper hover', item);
        },
        canDrop(item, monitor) {
          return inserting === id;
        },
        drop(item: any, monitor) {
          const { type, name, source, id } = item;
          const { hasSlot } = schema;
          if (!hasSlot) {
            return;
          }
          if (source === DragSourceType.COMPONENT_PANEL) {
            // 新增
            const initialState = generateInitialState(item.schema);
            const newSchemaNode = {
              id: generateComponentId(type),
              type: type,
              state: initialState,
              layout: {
                type: LayoutType.GRID,
                width: item.schema.layout.width,
                height: item.schema.layout.height,
                inSlot: SlotType.COMMON,
              },
            };

            const { setState } = useStatesStore.getState();
            const { appendChild } = useSchemaStore.getState();

            setState(newSchemaNode.id, initialState);
            appendChild(schemaNode.id, newSchemaNode);
            mountMethods(newSchemaNode.id);
          }
          if (
            source === DragSourceType.CANVAS ||
            source === DragSourceType.SLOT
          ) {
            // 更新
            const { moveChild } = useSchemaStore.getState();
            moveChild(id, schemaNode.id, SlotType.COMMON);
          }
          evtManager.emit(EventType.DROP, {
            item,
            target: DragTargetType.SLOT,
          });
        },
      }),
      [schema, schemaNode.id, setInserting, isDragging, inserting],
    );

    useEffect(() => {
      if (!schema.hasSlot || !isDragging) {
        return;
      }
      if (isDragOver) {
        setInserting(schemaNode.id);
      } else {
        if (inserting === schemaNode.id) {
          setInserting('');
        }
      }
    }, [isDragOver, schemaNode.id, schema, inserting, isDragging]);

    return (
      <div ref={drop} className={styles['component-drop-anchor']}>
        <Component {...props} />
      </div>
    );
  };
};

export const domRecordWrapper = (Component) => {
  return (props) => {
    const { schemaNode = {} } = props;
    const { id } = schemaNode;

    const containerRef = useRef<HTMLDivElement>(null);
    const setContainer = useCanvasStore((state) => state.setContainer);
    const deleteContainer = useCanvasStore((state) => state.deleteContainer);
    useEffect(() => {
      if (!id || !containerRef.current) {
        return;
      }
      setContainer(id, containerRef.current);
      return () => {
        if (!id) {
          return;
        }
        deleteContainer(id);
      };
    }, [id, setContainer, deleteContainer]);

    return (
      <div
        id={id}
        className={styles['component-container-inner']}
        ref={containerRef}
      >
        <Component {...props} />
      </div>
    );
  };
};

export function dragWrapper(Component) {
  return (props) => {
    const { schemaNode = {}, _isRoot } = props;
    const { id, layout = {}, style = {}, name, type } = schemaNode;
    const schema = useComponentStore((state) => state[type]?.schema);
    const setSelected = useCanvasStore((state) => state.setSelected);
    const setHovered = useCanvasStore((state) => state.setHovered);
    const mode = useGlobalStore((state) => state.mode);
    const isDraggingOnCanvas = useDragStore((state) => state.isDragging);

    const onSelected = useCallback(
      (e: React.MouseEvent) => {
        setSelected(id);
        e.stopPropagation();
      },
      [setSelected, id],
    );

    const onMouseOver = useCallback(
      (e: React.MouseEvent) => {
        setHovered(id);
        e.stopPropagation();
      },
      [setHovered, id],
    );

    const onMouseOut = useCallback((e: React.MouseEvent) => {
      setHovered('');
      e.stopPropagation();
    }, []);

    const markDragging = useDragStore((state) => state.markDragging);
    const markDragEnd = useDragStore((state) => state.markDragEnd);

    const [, drag, preview] = useDrag(
      () => ({
        type: DragItemType.COMPONENT,
        collect: (monitor) => ({
          isDragging: monitor.isDragging(),
          cursorOffset: monitor.getInitialClientOffset(),
        }),
        canDrag(monitor) {
          return true;
        },
        item: (monitor: DragSourceMonitor) => {
          const dragItem = {
            type,
            name,
            itemType: DragItemType.COMPONENT,
            layout: { ...layout },
            source: DragSourceType.CANVAS,
            schema,
            id,
          };
          markDragging({ ...dragItem });
          return dragItem;
        },
        end(draggedItem, monitor) {
          markDragEnd();
        },
      }),
      [schema, markDragEnd, markDragging, id, layout],
    );

    useEffect(() => {
      const emptyImage = getEmptyImage();
      emptyImage.style.cursor = 'grabbing';
      preview(emptyImage, { captureDraggingState: true });
    }, [isDraggingOnCanvas]);

    return (
      <div
        ref={mode === 'edit' && !_isRoot ? drag : undefined}
        onClick={onSelected}
        onMouseOver={onMouseOver}
        onMouseOut={onMouseOut}
        className={styles['component-drag-anchor']}
        style={{ cursor: isDraggingOnCanvas ? 'grabbing' : '' }}
      >
        <Component {...props} style={style} schema={schema} />
      </div>
    );
  };
}

export function eventsWrapper(Component) {
  return (props) => {
    const id = props.schemaNode?.id;
    const events = useActionStore((state) => state.events[id]);
    const setState = useStatesStore((state) => state.setState);

    const eventMap = useShallowMemo(() => {
      const schema = getSchemaById(id);
      const groupedEvents = groupBy(events, 'type');
      schema.events?.forEach((event) => {
        if (!groupedEvents[event.type]) {
          groupedEvents[event.type] = [];
        }
      });
      return mapValues(groupedEvents, (evts, eventType) => {
        return (e) => {
          // 将内置事件集成到业务事件中
          const evtSchema = schema.events?.find((e) => e.type === eventType);
          if (evtSchema?.bindState) {
            const newValue = getEventValue(e);
            setState(id, { [evtSchema.bindState]: newValue });
          }
          evts.forEach((evt) => {
            try {
              evt.action.callback(e);
            } catch (error) {
              console.error('event exec error', evt, error);
            }
          });
        };
      });
    }, [id, events]);

    return <Component {...props} {...eventMap} />;
  };
}

export function contextMenuWrapper(Component) {
  return (props) => {
    const id = props?.schemaNode?.id;
    const { _isRoot } = props;
    const setSelected = useCanvasStore((state) => state.setSelected);
    const deleteNode = useSchemaStore((state) => {
      return state.deleteNode;
    });

    const menuItems = useMemo(() => {
      const items: any[] = [
        {
          key: 'delete',
          label: (
            <Typography color="error" fontSize={12}>
              删除
            </Typography>
          ),
          hidden: _isRoot,
          onClick() {
            deleteNode(id);
          },
        },
      ];

      if (props.schemaNode.type === 'container') {
        items.unshift({
          key: 'heightAdaption',
          label: (
            <Typography color="textPrimary" fontSize={12}>
              高度自适应
            </Typography>
          ),
          onClick() {
            if (!id) {
              return;
            }
            const componentSize = getComponentSizeInCanvas(id);
            const bottomNode = getBottomNode(id);
            const bottomPx = bottomNode
              ? (bottomNode.layout.y + bottomNode.layout.height - 1) *
                getGridItemRowHeight(id)
              : 0;
            useSchemaStore.getState().applyChanges([
              {
                target: id,
                type: 'update',
                callback: () => {
                  if (!bottomNode) {
                    return;
                  }
                  scrollIntoView(bottomNode.id, {
                    behavior: 'smooth',
                    block: 'end',
                    inline: 'nearest',
                  });
                },
                payload: {
                  style: {
                    ...(props.schemaNode?.style || {}),
                    height: Math.max(componentSize.height, bottomPx),
                  },
                },
              },
            ]);
          },
        });
      }

      return items;
    }, [props.schemaNode?.type, _isRoot]);

    return (
      <ContextMenu
        menuItems={menuItems}
        onDisplay={() => {
          id && setSelected(id);
        }}
        style={{
          flex: 1,
          minHeight: 0,
        }}
      >
        <Component {...props} />
      </ContextMenu>
    );
  };
}

export function gridLayerWrapper(Component) {
  return (props) => {
    const { schemaNode = {} } = props;
    const layout =
      useSchemaStore(
        useShallow((state) => ({
          x: state.plainSchema[schemaNode.id]?.layout.x,
          y: state.plainSchema[schemaNode.id]?.layout.y,
          width: state.plainSchema[schemaNode.id]?.layout.width,
          height: state.plainSchema[schemaNode.id]?.layout.height,
        })),
      ) || {};
    const gridStyles: CSSProperties = {
      gridColumn: `${layout.x} / span ${layout.width || 1}`,
      gridRow: `${layout.y} / span ${layout.height || 1}`,
    };
    return (
      <div className={styles['component-container']} style={gridStyles}>
        <div className={styles['component-container-flex']}>
          <Component {...props} />
        </div>
      </div>
    );
  };
}

export function statesWrapper(Component) {
  return (props) => {
    const id = props.schemaNode?.id;
    const states = useStatesStore((states) => states[id]);

    const [_, forceUpdate] = useReducer((x) => x + 1, 0);
    if (id) {
      setForceUpdate(id, forceUpdate);
    }

    const isRoot = useSchemaStore(
      (state) => state.schema.id === props.schemaNode?.id,
    );

    return <Component {...props} {...states} _isRoot={isRoot} />;
  };
}

export function withPropagationControl(Component) {
  return (props) => {
    const { schemaNode } = props;
    const isSelected = useCanvasStore(
      (state) => state.selected === schemaNode?.id,
    );
    const handleWheelCapture = useCallback(
      (e) => {
        if (!e.ctrlKey && isSelected) {
          e.stopPropagation();
        }
      },
      [isSelected, schemaNode],
    );
    return (
      <div onWheelCapture={handleWheelCapture}>
        <Component {...props} />
      </div>
    );
  };
}
