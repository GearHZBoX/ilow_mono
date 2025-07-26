import { enqueueSnackbar } from 'notistack';
import useComponentStore from './components/store';
import {
  DATE_FORMAT,
  EEvent,
  expressionRegExp,
  GRID_COLUMN_COUNT,
  GRID_ROW_HEIGHT,
  OperationType,
  WindowMessageType,
} from './constant';
import { useSchemaStore } from './schema';
import dayjs from 'dayjs';
import { map, isObject, mapValues, pick } from 'lodash-es';
import { ChangeEvent, SyntheticEvent } from 'react';
import useGlobalStore, { recordOperation } from './globalStore';
import { OperationLog } from './type';
import { useStatesStore } from './states';
import useCanvasStore from './canvas/store';
import packageJSON from '../../package.json';
import { getChildren } from './schema/utils';
import { recordEvent } from '../api/event';
import { UAParser } from 'ua-parser-js';
import fastJson from 'fast-json-stringify';
import semver from 'semver';

export const generateComponentId = (type: string) => {
  const plainSchema = useSchemaStore.getState().plainSchema;
  const allNodes = Object.values(plainSchema);
  const specNodes = allNodes.filter((node: any) => node.type === type);
  let suffixIds: any[] = [];
  const suffixRegExp = new RegExp(`^${type}(\\d+)$`);
  specNodes.forEach((node: any) => {
    const matches = suffixRegExp.exec(node.id);
    if (!matches) {
      return;
    }
    suffixIds.push(Number(matches[1]));
  });

  if (!suffixIds.length) {
    return `${type}1`;
  }

  suffixIds = suffixIds.sort((a, b) => a - b);

  let i = 0;
  for (; i < suffixIds.length; i++) {
    if (i + 1 < suffixIds[i]) {
      break;
    }
  }
  return `${type}${i + 1}`;
};

export const generatePreviewInitialState = (schema: any = {}) => {
  const initialState = generateInitialState(schema, true);
  return mapValues(initialState, (value) => {
    if (typeof value === 'string' && expressionRegExp.test(value)) {
      return '';
    }
    return value;
  });
};

export const generateInitialState = (schema: any = {}, preview = false) => {
  const { attributes } = schema;
  if (!Array.isArray(attributes)) {
    return {};
  }
  const initialState = {};
  attributes.forEach((attribute) => {
    const { key, defaultValue, previewValue } = attribute;
    initialState[key] = defaultValue;
    if (preview) {
      initialState[key] = previewValue || defaultValue;
    }
  });
  return initialState;
};

export const getCanvasRootElement = () => {
  return document.getElementById('canvas-content-root');
};

export const getOffsetInRoot = ({ x, y }, root?: HTMLElement) => {
  const rootElement = root || getCanvasRootElement();
  if (!rootElement) {
    return { x, y };
  }
  const rootRect = rootElement.getBoundingClientRect();

  const relativeX = x - rootRect.x;
  const relativeY = y - rootRect.y;

  return { x: relativeX, y: relativeY };
};

export const getDropArea = (nodeId) => {
  return document.getElementById(`drop-area-${nodeId}`) as HTMLElement;
};

export const getGridDispayArea = (nodeId) => {
  return document.getElementById(`grid-display-area-${nodeId}`) as HTMLElement;
};

export const getScrollWrapper = (nodeId) => {
  return document.getElementById(`scroll-wrapper-${nodeId}`) as HTMLElement;
};

export const getGridItemRowHeight = (nodeId) => {
  if (!nodeId) {
    return GRID_ROW_HEIGHT;
  }
  const states = useStatesStore.getState()[nodeId];
  return states.rowHeight || GRID_ROW_HEIGHT;
};

export const getGridItemWidthV2 = (nodeId) => {
  if (!nodeId) {
    return getGridItemWidth();
  }
  const states = useStatesStore.getState()[nodeId] || {};
  const { columnCount } = states;
  const dropArea = getDropArea(nodeId);
  return dropArea.offsetWidth / (columnCount || GRID_COLUMN_COUNT);
};

export const getGridItemWidth = () => {
  const canvasRootElement = getCanvasRootElement();
  if (!canvasRootElement) {
    return 0;
  }
  return canvasRootElement.offsetWidth / GRID_COLUMN_COUNT;
};

export const transferCoordiToGrid = (
  coordi: any,
  gridItemWidth: number,
  gridItemHeight: number,
) => {
  return {
    x: Math.round(coordi.x / gridItemWidth) + 1,
    y: Math.round(coordi.y / gridItemHeight) + 1,
  };
};

export const transferLayoutToGridPoints = (layout) => {
  const { x, y, width, height } = layout;
  return {
    topLeft: { x, y },
    topRight: { x: x + width, y },
    bottomLeft: { x, y: y + height },
    bottomRight: { x: x + width, y: y + height },
  };
};

export const transferGridPointsToLayout = (points) => {
  const { topLeft, bottomRight, topRight, bottomLeft } = points;
  if (topLeft && bottomRight) {
    return {
      x: topLeft.x,
      y: topLeft.y,
      width: bottomRight.x - topLeft.x,
      height: bottomRight.y - topLeft.y,
    };
  }
  return {
    type: 'grid',
    x: bottomLeft.x,
    y: topRight.y,
    width: topRight.x - bottomLeft.x,
    height: bottomLeft.y - topRight.y,
  };
};

export const isInRect = (source, rect) => {
  const { x, y } = source;
  return (
    x > rect.x &&
    x < rect.x + rect.width &&
    y > rect.y &&
    y < rect.y + rect.height
  );
};

export const hasCoincidence = (layout1, layout2) => {
  const points1 = transferLayoutToGridPoints(layout1);
  const points2 = transferLayoutToGridPoints(layout2);

  const areaCoincidence = !(
    points1.topLeft.x >= points2.topRight.x ||
    points1.topRight.x <= points2.topLeft.x ||
    points1.topLeft.y >= points2.bottomLeft.y ||
    points1.bottomLeft.y <= points2.topLeft.y
  );

  return areaCoincidence;
};

export const generateShortId = (prefix?: string) => {
  let idBody = Math.random().toString(36).substring(2, 8);
  if (prefix) {
    idBody = `${prefix}-${idBody}`;
  }
  return idBody;
};

export const now = () => {
  return dayjs().format(DATE_FORMAT);
};

export const isAfter = (date1, date2) => {
  return dayjs(date1).isAfter(dayjs(date2));
};

export const isBefore = (date1, date2) => {
  return dayjs(date1).isBefore(dayjs(date2));
};

export const isSame = (date1, date2) => {
  return dayjs(date1).isSame(dayjs(date2));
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

/**
 * 通过组件id获取组件定义schema
 * @param id
 * @returns
 */
export const getSchemaById = (id) => {
  const { type } = useSchemaStore.getState().plainSchema[id] || {};
  return getSchemaByType(type);
};

export const getSchemaByType = (type) => {
  return useComponentStore.getState()[type]?.schema || {};
};

const asyncQueue: any[] = [];
export const runAsync = (callback) => {
  asyncQueue.push(callback);
  window.postMessage({ type: 'runAsyncSignal' });
  const handler = (e) => {
    if (e.data.type !== 'runAsyncSignal') {
      return;
    }
    while (asyncQueue.length) {
      const cb = asyncQueue.shift();
      if (typeof cb === 'function') {
        cb();
      }
    }
    window.removeEventListener('message', handler);
  };
  window.addEventListener('message', handler);
};

export const makeReadOnly = (obj) => {
  return new Proxy(obj, {
    get(target, p, receiver) {
      const value = target[p];
      if (typeof value === 'object') {
        return makeReadOnly(value);
      }
      return value;
    },
    set(target, p, newValue, receiver) {
      console.error('object is readonly');
      return false;
    },
    ownKeys(target) {
      return Reflect.ownKeys(target);
    },
  });
};

export const onGithubIo = () => {
  return window.location.host.includes('github.io');
};

/**
 * 从 React 事件对象中获取值
 * @param event React 事件对象
 * @returns 事件对应的值
 */
export function getEventValue<T>(event: SyntheticEvent): T {
  if (typeof event === 'string') {
    return event;
  }
  const target = event.target as any;

  // 不是事件型的值，直接返回
  if (!target) {
    return event as any;
  }

  // 处理 checkbox 和 radio
  if (target.type === 'checkbox' || target.type === 'radio') {
    return (target as HTMLInputElement).checked as unknown as T;
  }

  // 处理文件输入
  if (target.type === 'file') {
    return (target as HTMLInputElement).files as unknown as T;
  }

  // 处理 select multiple
  if (target instanceof HTMLSelectElement && target.multiple) {
    return Array.from(target.selectedOptions).map(
      (option) => option.value,
    ) as unknown as T;
  }

  // 默认返回 value
  return target.value as unknown as T;
}

export const preview = (siteId) => {
  const previewWindow = window.open(`/low-code/previewer/${siteId}`, '_blank');
  let timer: any;
  const timeout = 5000;
  const startTime = Date.now();
  function sendMsg() {
    console.log('poll previewer');
    previewWindow!.postMessage({
      type: WindowMessageType.CANVAS_SCHEMA,
      data: useSchemaStore.getState().getSerializedSchema(),
    });
    const now = Date.now();
    if (now - startTime > timeout) {
      console.log('poll stop for timeout');
      clearTimeout(timer);
      return;
    }
    timer = setTimeout(sendMsg, 500);
  }
  const handler = (e) => {
    const msgType = e.data.type;
    if (msgType === WindowMessageType.PREVIEWER_ACK) {
      console.log('receive ack from previewer, stop polling');
      clearTimeout(timer);
      window.removeEventListener('message', handler);
    }
  };
  window.addEventListener('message', handler);
  runAsync(sendMsg);
  // 兼容 github.io spa
  if (onGithubIo()) {
    localStorage.setItem(
      'schemaData',
      JSON.stringify(useSchemaStore.getState().getSerializedSchema()),
    );
  }
};

function downloadFile(content, fileName, fileType) {
  const blob = new Blob([content], { type: fileType });

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName || 'download';

  document.body.appendChild(a);
  a.click();

  setTimeout(() => {
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, 100);
}

const schemaStringify = fastJson({
  title: 'UI Node',
  description: '可递归嵌套的 UI 节点定义',
  type: 'object',
  properties: {
    // --- 基础属性 ---
    type: {
      type: 'string',
      description: '节点类型（如 container/input/button）',
      examples: ['container', 'input', 'button'],
    },
    id: {
      type: 'string',
      description: '节点唯一标识符',
      examples: ['container1', 'button1'],
    },
    debugging: {
      type: 'boolean',
      description: '是否启用调试模式',
      default: false,
    },

    // --- 状态与配置 ---
    state: {
      type: 'object',
      description: '节点动态状态和配置',
      additionalProperties: true,
      examples: [
        { display: 'grid', columnCount: '16' },
        { text: '点击请求', color: 'primary' },
      ],
    },

    // --- 布局信息 ---
    layout: {
      type: 'object',
      description: '节点布局属性',
      properties: {
        type: { type: 'string' },
        width: { type: 'integer' },
        height: { type: 'integer' },
        minHeight: { type: 'integer' },
        x: { type: 'integer' },
        y: { type: 'integer' },
        inSlot: { type: 'string' },
      },
      additionalProperties: true,
    },

    // --- 子节点 ---
    children: {
      type: 'array',
      description: '子节点列表',
      items: { $ref: '#' }, // 递归引用自身
    },

    // --- 交互事件 ---
    events: {
      type: 'array',
      description: '节点绑定的事件列表',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          type: { type: 'string' },
          action: {
            type: 'object',
            properties: {
              type: { type: 'string' },
              options: {
                type: 'object',
                properties: {
                  sourceCode: { type: 'string' },
                  runQueryId: { type: 'string' },
                },
              },
            },
          },
        },
      },
    },

    // --- 扩展功能 ---
    extensions: {
      type: 'object',
      description: '扩展功能（如 API 查询）',
      properties: {
        queries: {
          type: 'object',
          additionalProperties: {
            type: 'object',
            properties: {
              type: { type: 'string' },
              name: { type: 'string' },
              id: { type: 'string' },
              options: {
                type: 'object',
                properties: {
                  method: { type: 'string' },
                  url: { type: 'string' },
                },
              },
            },
          },
        },
      },
    },

    // --- 样式与外观 ---
    style: {
      type: 'object',
      description: '节点样式',
      additionalProperties: true,
      examples: [{ height: 680 }],
    },
  },
  required: ['type', 'id'],
});
export const fastStringifySchema = (schema) => {
  try {
    return schemaStringify(schema);
  } catch {
    return '';
  }
};

export const monitor = (fn) => {
  let res = undefined;
  const startTime = performance.now();
  res = fn();
  const endTime = performance.now();
  console.log(`function ${fn} cost ${endTime - startTime}ms`);
  return res;
};

export const exportSchema = () => {
  const serilaizedSchema = useSchemaStore.getState().getSerializedSchema();
  downloadFile(
    JSON.stringify(serilaizedSchema, null, 2),
    `schema.${now()}.json`,
    'text/json',
  );
};

export const readFile = (cb, options) => {
  const { readType = 'text', fileType = '' } = options;
  const fileInput = document.createElement('input');
  fileInput.type = 'file';
  if (fileType) {
    fileInput.accept = fileType;
  }

  fileInput.addEventListener('change', (e) => {
    const file = fileInput.files?.[0];
    if (!file) {
      return;
    }
    const reader = new FileReader();
    if (!readType || readType === 'text') {
      reader.readAsText(file);
    }
    reader.onload = (e) => {
      const content = e.target?.result;
      cb(content);
    };
  });

  fileInput.click();
};

export const uploadSchema = () => {
  readFile(
    (content) => {
      try {
        const schema = JSON.parse(content);
        console.log('upload schema', schema);
        useSchemaStore.getState().initialSchema(schema);
        enqueueSnackbar('导入完成', {
          variant: 'success',
        });
      } catch (err) {
        console.error('schema upload error', err);
        enqueueSnackbar('导入失败', {
          variant: 'error',
        });
      }
    },
    { fileType: 'application/json' },
  );
};

export const isDev = () => {
  return (
    process.env.NODE_ENV === 'development' || process.env.NODE_ENV === 'dev'
  );
};

export const isProd = () => {
  return (
    process.env.NODE_ENV === 'production' || process.env.NODE_ENV == 'prod'
  );
};

export const isSystemInDarkMode = () => {
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
};

export const devExpose = (key: string, value) => {
  if (isDev() && !Object.hasOwn(window, key)) {
    Object.defineProperty(window, key, {
      get() {
        return typeof value === 'function' ? value() : value;
      },
    });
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

export const safeStringifyJSON = (input: any, ...args: any[]) => {
  try {
    return JSON.stringify(input, ...args);
  } catch (error) {
    console.error('json stringify error', error);
    return '{}';
  }
};

export const undo = () => {
  const { operationStack, versionCursor } = useGlobalStore.getState();
  if (operationStack.length <= 1 || versionCursor <= 0) {
    return;
  }
  const operation = operationStack[versionCursor - 1];

  const { schema } = operation;
  const { initialSchema } = useSchemaStore.getState();
  initialSchema(safeParseJSON(schema));

  useGlobalStore.setState({ versionCursor: versionCursor - 1 });

  enqueueSnackbar('回滚（UNDO）', {
    anchorOrigin: {
      vertical: 'bottom',
      horizontal: 'right',
    },
    variant: 'info',
    autoHideDuration: 3000,
    preventDuplicate: true,
  });

  // 异步新增revert操作日志
  // runAsync(() => {
  //   const revertOperation = generateRevertOperation(operation);
  //   recordOperation(revertOperation);
  // });
};

export const redo = () => {
  const { operationStack, versionCursor } = useGlobalStore.getState();
  if (versionCursor >= operationStack.length - 1) {
    return;
  }
  const operation = operationStack[versionCursor + 1];

  const { schema } = operation;
  const { initialSchema } = useSchemaStore.getState();
  initialSchema(safeParseJSON(schema));

  useGlobalStore.setState({ versionCursor: versionCursor + 1 });

  enqueueSnackbar('前进（REDO）', {
    anchorOrigin: {
      vertical: 'bottom',
      horizontal: 'right',
    },
    variant: 'info',
    autoHideDuration: 3000,
    preventDuplicate: true,
  });
};

export const getDefaultOperationLog = (): OperationLog => {
  return {
    name: '初始',
    operator: '',
    schema: safeStringifyJSON(useSchemaStore.getState().getSerializedSchema()),
    time: now(),
    type: 'initial',
    version: 1,
  };
};

export function getOS() {
  const platform = navigator.platform.toLowerCase();

  if (platform.includes('win')) {
    return 'Windows';
  }
  if (platform.includes('mac')) {
    return 'macOS';
  }
  if (platform.includes('linux')) {
    return 'Linux';
  }
  if (['iphone', 'ipad', 'ipod'].some((v) => platform.includes(v))) {
    return 'iOS';
  }
  if (platform.includes('android')) {
    return 'Android';
  }

  return 'Unknown';
}

export const transformDataType = (data: any, accept: string) => {
  if (typeof data === accept) {
    return data;
  }
  let result = data;
  switch (accept) {
    case 'string':
      result = String(data);
      break;
    case 'number':
      result = Number(data);
      break;
    default:
      break;
  }

  return result;
};

export const getRootId = () => {
  return useSchemaStore.getState().schema.id;
};

export const getPackageJSON = () => {
  return packageJSON;
};

export const scrollIntoView = (
  nodeId: string,
  scrollOptions: ScrollIntoViewOptions = {
    behavior: 'smooth',
    block: 'nearest',
    inline: 'nearest',
  },
) => {
  const container = useCanvasStore.getState().containers[nodeId] as HTMLElement;
  if (!container) {
    return;
  }
  container.scrollIntoView(scrollOptions as any);
};

export const sleep = async (timeout: number) => {
  return new Promise<void>((resolve) => {
    setTimeout(() => resolve(), timeout);
  });
};

export const transferPxStringToNumber = (px: string) => {
  return Number(px.split('px')[0]);
};

/**
 * 获取组件在画布中的像素宽高，可以理解为选中框的大小，不过还需要减去paddind
 * @param nodeId
 */
export const getComponentSizeInCanvas = (nodeId) => {
  const scrollWrapper = getScrollWrapper(nodeId);
  const rect = scrollWrapper.getBoundingClientRect();
  const computedStyle = getComputedStyle(scrollWrapper);

  return {
    height:
      rect.height -
      transferPxStringToNumber(computedStyle.paddingTop) -
      transferPxStringToNumber(computedStyle.paddingBottom) -
      transferPxStringToNumber(computedStyle.borderTop) -
      transferPxStringToNumber(computedStyle.borderBottom) -
      5,
    width:
      rect.width -
      transferPxStringToNumber(computedStyle.paddingLeft) -
      transferPxStringToNumber(computedStyle.paddingRight),
  };
};

export const getBottomNode = (scope: string) => {
  const scopedChildren = getChildren(scope);
  let bottomNode = scopedChildren?.[0] || null;
  scopedChildren.forEach((node) => {
    const bottom = node.layout?.y + node.layout?.height;
    if (bottom > bottomNode.layout.y + bottomNode.layout.height) {
      bottomNode = node;
    }
  });
  return bottomNode;
};

export const generateSafeContext = (whitelist: any) => {
  const context = Object.create(null);
  Object.assign(context, whitelist);

  return new Proxy(context, {
    // has(target, key) {
    //   return false;
    // },
    set() {
      return false;
    },
    get(target, key) {
      if (key in target) {
        return target[key];
      }
      if (typeof key !== 'symbol') {
        throw new Error(`未授权属性访问 ${key}`);
      }
    },
  });
};

export const getMuiStyleElements = () => {};

const parser = new UAParser();
export const recordEEvent = (type: EEvent, detail: any) => {
  const envData = {
    timestamp: new Date().toISOString(), // 上报时间
    url: window.location.href, // 当前页面 URL
    referrer: document.referrer, // 来源页
    language: navigator.language, // 用户语言
    screen: `${window.screen.width}x${window.screen.height}`, // 屏幕分辨率
  };
  return recordEvent({
    type,
    detail,
    env: { ...parser.getResult(), ...envData },
  });
};

export function getAvatarAlt(username: string) {
  if (!username || username.length === 0) return '';

  const firstChar = username.charAt(0);
  const isChinese = /[\u4e00-\u9fa5]/.test(firstChar);

  if (isChinese) {
    return firstChar; // 中文取第一个字符
  } else {
    return username.substring(0, 2); // 英文取前两个字符
  }
}

export function getLatestVersion(siteVersions: any[]) {
  const sortedVersion = siteVersions.sort((a, b) =>
    semver.lt(a.version, b.version) ? 1 : -1,
  );
  return sortedVersion[0];
}
