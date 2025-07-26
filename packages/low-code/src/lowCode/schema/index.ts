import { create } from 'zustand';
import {
  isNil,
  merge,
  cloneDeep,
  set as _set,
  some,
  isEmpty,
  isNumber,
} from 'lodash-es';
import { useStatesStore } from '../states';
import {
  deepMap,
  generateInitialState,
  getSchemaByType,
  runAsync,
} from '../misc';
import useComponentStore from '../components/store';
import { EventType, ExpressionHost, SlotType } from '../constant';
import { useActionStore } from '../action';
import { mountMethods, unmountMethods } from '../action/methods';
import useCanvasStore from '../canvas/store';
import {
  compileExpression,
  compileExpressionV2,
  updateExpressionContext,
} from '../expression';
import evtManager from '../event';
import { initialQueries, useDataSourceStore } from '../dataSource/store';
import { isRoot } from './utils';

export const getInitialSchema = () => ({
  type: 'container',
  id: 'container1',
  state: {
    ...generateInitialState(getSchemaByType('container')),
    columnCount: 8,
  },
  layout: {},
});

export const deps = {};

export function resolveNodeDeps(node) {
  const expressionRegExp = /\{\{([\s\S]*?)\}\}/;
  const newState = {};
  deepMap(node.state, (value, key, path) => {
    if (typeof value !== 'string' || !expressionRegExp.test(value)) {
      return;
    }
    const [returnValue, fieldDeps] = compileExpressionV2(value, {
      type: ExpressionHost.COMPONENT_STATE,
      path: `${node.id}.${path.join('.')}`,
    });
    // 字段在表达式中引用了自己
    const isNested = some(
      fieldDeps,
      (dep) => dep.id === node.id && dep.key === path.join('.'),
    );
    if (isNested) {
      console.error('nested expression');
      return;
    }
    _set(newState, path, returnValue);
    useStatesStore.getState().setStatePrecisely(node.id, path, returnValue);
    deps[[node.id, ...path].join('.')] = fieldDeps;
  });
}

function travisSchema(node, callback, parent = null) {
  if (!node) {
    return;
  }
  callback(node, parent);
  if (Array.isArray(node.children)) {
    let index = 0;
    for (; index < node.children.length; index++) {
      travisSchema(node.children[index], callback, node);
    }
  }
}

function travisSchemaIterative(node, callback) {
  const stack: any[] = [];
  let current = {
    node,
    parent: null,
  };
  while (stack.length || current) {
    callback(current.node, current.parent);
    if (Array.isArray(current.node.children)) {
      stack.push(
        ...current.node.children
          .reverse()
          .map((n) => ({ node: n, parent: current.node })),
      );
    }
    current = stack.pop();
  }
}

export function mapSchema(node, mapper, path: string[] = []) {
  const copiedNode = { ...node };
  const pathForChild = [...path, copiedNode.id];
  if (Array.isArray(copiedNode.children)) {
    copiedNode.children = [...copiedNode.children];
    for (let index = 0; index < copiedNode.children.length; index++) {
      copiedNode.children[index] = mapSchema(
        copiedNode.children[index],
        mapper,
        pathForChild,
      );
    }
  }
  return mapper(copiedNode, path);
}

const useSchemaStore = create<any>((set, get) => ({
  schema: {},
  plainSchema: {},
  stack: [],
  getSerializedSchema: () => {
    const { schema } = get();
    const clonedSchema = cloneDeep(schema);
    travisSchemaIterative(clonedSchema, (node, parent) => {
      delete node.parent;
      if (node.events) {
        node.events.forEach((event) => {
          event.action.callback = String(event.action.callback);
        });
      }
    });
    clonedSchema.extensions = {
      queries: useDataSourceStore.getState().getSerializedQueries(),
    };
    return clonedSchema;
  },
  initialSchema: (schema) => {
    console.log('init schema');
    const { setState, clearStates } = useStatesStore.getState();
    const componentInfos = useComponentStore.getState();
    const { addEvent, reset } = useActionStore.getState();
    const plainSchema: any = {};
    clearStates();
    // 处理请求，其他模块可能依赖请求
    const { queries } = schema.extensions || {};
    if (queries) {
      initialQueries(queries);
    }
    travisSchema(schema, (node, parent) => {
      // 挂载方法，这一步需要先于事件挂载，否则挂载事件时可能找不到对应回调函数
      mountMethods(node);
      setState(
        [node.id],
        node.state || generateInitialState(componentInfos[node.type]?.schema),
      );
      plainSchema[node.id] = node;
      node.parent = parent;
    });
    set({ schema, plainSchema });
    // 初始化表达式
    runAsync(() => {
      updateExpressionContext();
      Object.values(plainSchema).forEach(resolveNodeDeps);
      // 挂载事件同时处理表达式
      reset();
      Object.keys(plainSchema).forEach((id) => {
        const node = plainSchema[id];
        if (node.events) {
          node.events.forEach((event) => {
            addEvent(node.id, event, false);
          });
        }
      });
    });
  },
  setSchema: (schema) => {
    const plainSchema = {};
    travisSchema(schema, (node, parent) => {
      plainSchema[node.id] = node;
      node.parent = parent;
    });
    set({ schema, plainSchema });
  },
  updateNode: (id, newNode, isMerge: boolean = true) =>
    set((state) => {
      const { plainSchema, schema } = state;
      const oldNode = plainSchema[id];
      if (!oldNode) {
        console.error('schema node not found', id);
        return;
      }
      if (isMerge) {
        merge(oldNode, newNode);
        plainSchema[id] = oldNode;
      } else {
        plainSchema[id] = newNode;
      }
      resolveNodeDeps(plainSchema[id]);
      return {
        plainSchema: { ...plainSchema },
        schema,
      };
    }),
  updateNodePrecisely: (id, path, value) =>
    set((state) => {
      const node = state.plainSchema[id];
      _set(node, path, value);
      state.plainSchema[id] = node;
      resolveNodeDeps(node);
      return {
        plainSchema: { ...state.plainSchema },
      };
    }),
  mountEvent: (id, event) =>
    set((state) => {
      const { plainSchema } = state;
      const schemaNode = plainSchema[id];
      const events = schemaNode.events || [];
      const eventIdx = events.findIndex((evt) => evt.id === event.id);
      if (eventIdx !== -1) {
        events.splice(eventIdx, 1, event);
      } else {
        events.push(event);
      }
      schemaNode.events = events;
      return {
        plainSchema,
      };
    }),
  removeEvent: (id, eventId) =>
    set((state) => {
      const { plainSchema } = state;
      const schemaNode = plainSchema[id];
      const events = schemaNode.events;
      if (events?.length) {
        const eventIdx = events.findIndex((event) => event.id === eventId);
        events.splice(eventIdx, 1);
      }
      return {
        plainSchema,
      };
    }),
  appendChild: (parentId, child, index?: number) =>
    set((state) => {
      const { plainSchema, schema } = state;
      const parent = plainSchema[parentId];
      if (!parent) {
        console.error('parent not found', parentId);
        return;
      }
      let { children } = parent;
      if (!children) {
        children = [];
      }
      if (isNil(index) || index >= children.length) {
        children.push(child);
      } else {
        children.splice(index, 0, child);
      }
      parent.children = children;

      plainSchema[child.id] = child;

      child.parent = parent;

      // 保证新增组件后已有表达式正常运行
      runAsync(() => {
        Object.values(plainSchema).forEach(resolveNodeDeps);
      });

      return { plainSchema: { ...plainSchema }, schema };
    }),
  moveChild: (id, targetParentId, slotType = '', idx = -1) =>
    set((state) => {
      const { plainSchema, schema } = state;
      const child = plainSchema[id];
      const targetParent = plainSchema[targetParentId];
      const sourceParent = child.parent;

      switch (slotType) {
        case SlotType.COMMON:
          child.layout = { ...child.layout, inSlot: slotType };
          break;
        default:
          break;
      }

      sourceParent.children?.splice(
        sourceParent.children.findIndex((item) => item === child),
        1,
      );
      const targetParentChildren = targetParent.children || [];
      if (idx === -1) {
        targetParentChildren.push(child);
      } else {
        targetParentChildren.splice(idx, 0, child);
      }
      targetParent.children = targetParentChildren;
      child.parent = targetParent;

      return { plainSchema: { ...plainSchema }, schema };
    }),
  deleteNode: (id, manual = true) =>
    set((state) => {
      const { plainSchema, schema, deleteNode } = state;
      if (id === schema.id) {
        return {};
      }
      const node = plainSchema[id];

      if (node.children) {
        node.children.forEach((child) => deleteNode(child.id));
      }

      // step 1 删除挂载的event
      const events = node.events;
      if (events) {
        const deleteEvent = useActionStore.getState().deleteEvent;
        events
          .map((event) => event.id)
          .forEach((eventId) => {
            deleteEvent(id, eventId);
          });
      }

      // step 2 删除组件的methods
      unmountMethods(id);

      // step 3 删除schema
      const parent = node.parent;
      const nodeIdxInChildren = parent.children.findIndex(
        (child) => child.id === id,
      );
      parent.children.splice(nodeIdxInChildren, 1);
      delete plainSchema[id];

      // step 4 重置 selected与hovered
      const { setSelected, setHovered } = useCanvasStore.getState();
      setSelected('');
      setHovered('');

      // step 5 删除组件依赖关系
      Object.keys(deps).forEach((depKey) => {
        const [nodeId] = depKey.split('.');
        if (nodeId === id) {
          delete deps[depKey];
        }
      });

      evtManager.emit(EventType.DELETE_NODE, { node, manual });

      return {
        schema: schema,
        plainSchema: { ...plainSchema },
      };
    }),
  applyChanges: (changes: any[]) =>
    set((state) => {
      const { plainSchema } = state;
      const callbacks: any[] = [];
      changes.forEach((change) => {
        if (typeof change === 'function') {
          change = change(plainSchema);
        }
        const node = plainSchema[change.target];
        if (!node) {
          return;
        }
        switch (change.type) {
          case 'update':
            Object.keys(change.payload).forEach((key) => {
              node[key] = change.payload[key];
            });
            break;
          default:
            break;
        }
        if (typeof change.callback === 'function') {
          callbacks.push(() => change.callback(node));
        }
      });

      // 等ui刷新了再执行回调
      if (callbacks.length) {
        runAsync(() => {
          let cb: any = null;
          while ((cb = callbacks.shift())) {
            cb();
          }
        });
      }

      return {
        plainSchema: { ...plainSchema },
      };
    }),
  refresh: (nodeId: string = '') =>
    set((state) => {
      const { plainSchema, schema } = state;
      if (!nodeId) {
        nodeId = schema.id;
      }
      const node = plainSchema[nodeId];
      node.freshCtr = isNumber(node.freshCtr) ? node.freshCtr + 1 : 1;
      return {
        plainSchema,
      };
    }),
  duplicateNode: (nodeId: string) => {
    if (isRoot(nodeId)) {
      return;
    }
    const { plainSchema } = get();
    const node = plainSchema[nodeId];
  },
}));

export function isChild(nodeId, parentId) {
  const { plainSchema } = useSchemaStore.getState();
  const node = plainSchema[nodeId];

  return parentId && node.parent?.id === parentId;
}

useSchemaStore.subscribe((state, prevState) => {
  const { selected } = useCanvasStore.getState();
  // 保证 selected 正确性
  if (!state.plainSchema[selected]) {
    useCanvasStore.setState({ selected: '' });
  }
});

Object.defineProperties(window, {
  __SCHEMA__: {
    get() {
      return useSchemaStore.getState().schema;
    },
  },
  __PLAIN_SCHEMA__: {
    get() {
      return useSchemaStore.getState().plainSchema;
    },
  },
  __STATE_DEP__: {
    get() {
      return deps;
    },
  },
});

export { useSchemaStore, travisSchema };
