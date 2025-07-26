import { ReactNode } from 'react';
import { useFormik } from 'formik';
import MessageBus from '../utils/messageBus';

interface CanvasPlugin {
  id: string;
  beforeRegister?: (messageBus: MessageBus) => void;
  render: () => ReactNode;
  beforeUnRegister?: (messageBus: MessageBus) => void;
}

interface Event {
  type: string;
  action: Action;
}

interface Action {
  type: string;
  options: any;
  advanced?: any;
}

interface MemoryAction extends Action {
  callback: Function;
}

export enum FormItemType {
  SELECT = 'select',
  INPUT = 'input',
  SWITCH = 'switch',
  EDITOR = 'editor',
  PASSWD = 'password',
}

interface FormItem {
  type?: FormItemType;
  field?: string;
  label?: string;
  required?: boolean;
  validate?: (value, context) => boolean | string;
  render?: (
    formItem: FormItem,
    formik: ReturnType<typeof useFormik>,
  ) => ReactNode;
  defaultValue?: any;
  [index: string]: any;
}

interface ControlComponentContext {
  target: string;
  source: string;
  self: string;
  eventId: string;
  eventType: string;
  options: any;
  api: {
    setStates: (id: string, states: any, merge?: boolean) => void;
  };
}

interface ComponentSchema {
  type: string;
  name: string;
  disablePan?: boolean;
  attributes: ComponentAttribute[];
  events?: ComponentEvent[];
  methods?: ComponentMethod[];
  layout: ComponentLayout;
  cover?: string;
}

export enum ComponentAttributeClassification {
  内容 = 'content',
  交互 = 'interaction',
  布局 = 'layout',
  边距 = 'spacing',
  外观 = 'appearence',
}

interface ComponentAttribute {
  key: string;
  widget: string;
  name: string;
  defaultValue: any;
  category:
    | 'content'
    | 'interaction'
    | 'spacing'
    | 'appearance'
    | 'other'
    | 'layout';
  previewValue?: any;
  widgetProps?: any;
  accept?: 'string' | 'number' | 'array' | 'object';
  hidden?: (states: any) => boolean | boolean;
}

interface ComponentEvent {
  type: string;
  name: string;
  bindState?: string;
}

interface ComponentMethod {
  type: string;
  name: string;
  optionSchema?: FormItem[];
  handler: (context: ControlComponentContext) => void;
}

interface ComponentLayout {
  width: number;
  height: number;
  minWidth?: number;
  minHeight?: number;
  // 在组件卡片预览时的长宽比
  aspectRatio?: number;
}

// 表达式调用的来源，也可以理解为宿主
interface ExpressionCalledSource {
  type: 'component' | string;
  id: string;
}

// 操作日志
interface OperationLog {
  type: string;
  name: string;
  operator: string;
  time: string;
  schema: string;
  version: 1;
  details?: any;
}

interface SchemaChange {
  target: string;
  type: 'update';
  payload: any;
}

interface Message {
  type: string;
  source: string;
  timestamp: number;
  payload?: any;
}

export enum DataSourceTypeEnum {
  REST接口 = 'restApi',
  mysql数据库 = 'mysql',
  mongo数据库 = 'mongo',
  ai = 'ai',
}

interface Query {
  id: string;
  type: DataSourceTypeEnum;
  options: any;
  callback: any;
}

interface DataSourceAttribute {
  field: string;
  name: string;
  widget: string;
  widgetProps?: any;
  defaultValue?: any;
}

interface DataSourceSchema {
  type: DataSourceTypeEnum;
  attributes: DataSourceAttribute[];
  conditions: any;
}
