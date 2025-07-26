export const DragItemType = {
  COMPONENT: 'component',
};

export const LayoutType = {
  INFINITY: 'infinity',
  GRID: 'grid',
};

export const DragSourceType = {
  COMPONENT_PANEL: 'component_panel',
  CANVAS: 'canvas',
  SLOT: 'slot',
};

export const DragTargetType = {
  CANVAS: 'canvas',
  SLOT: 'slot',
};

// 默认 10 / 8 吧
export const GRID_ROW_HEIGHT = 8;
export const GRID_COLUMN_COUNT = 12;

export const EventType = {
  DROP: 'drop',
  DRAG_START: 'drag-start',
  DRAGGING: 'dragging',
  STATE_CHANGE: 'state-change',
  RESIZE_START: 'resize-start',
  RESIZE_END: 'resize-end',
  DELETE_NODE: 'delete-node',
};

export const RESIZE_SQUARE_SIZE = 5;
export const RESIZE_EDGE_SIZE = 3;

export const WindowMessageType = {
  CANVAS_SCHEMA: 'canvasSchema',
  PREVIEWER_ACK: 'previewerAck',
};

export const SlotType = {
  COMMON: 'common',
};

export const Theme = {
  CANVAS_SELECTED: 'rgba(24,148,225,1)',
  CANVAS_HOVERED: 'rgba(24,148,225,1)',
  CANVAS_RESIZE_ANCHOR: 'rgba(43,124,210,1)',
  CANVAS_PREVIEW_GRID: 'rgba(43,124,210,.3)',
};

export const ActionType = {
  CONTROL_COMPONENT: 'controlComponent',
  RUN_SCRIPT: 'runScript',
  NOTIFY: 'notify',
  NAVIGATION: 'navigation',
  RUN_QUERY: 'runQuery',
};

export const DATE_FORMAT = 'YYYY-MM-DD HH:mm:ss.SSS';
export const expressionRegExp = /\{\{([\s\S]*?)\}\}/;

export const OperationType = {
  ADD_UI: 'addUI',
  REMOVE_UI: 'removeUI',
};

export const MessageBusChannel = {
  CANVAS_PLUGIN_UPDATE_UI: 'canvas.plugin.command.update_ui',
  CANVAS_PLUGIN_HANDLE_SCHEMA: 'canvas.plugin.command.handle_schema',
};

export const NOOP = () => null;

export const DEFAULT_LOCAL_DEV_PORT = 9001;

export const GlobalChannel = {
  EDITOR_QUERY: 'editor.query',
};

export const ExpressionHost = {
  COMPONENT_STATE: 'componentState',
};

export enum EEvent {
  ENTER_SITE = 'enter-site',
}
