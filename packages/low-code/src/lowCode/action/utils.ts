import { get, merge } from 'lodash-es';
import useComponentStore from '../components/store';
import { ActionType } from '../constant';
import { deepMap, makeReadOnly } from '../misc';
import Sandbox from '../../utils/sandbox/function';
import { useStatesStore } from '../states';
import { getComponentMethods } from './methods';
import { enqueueSnackbar } from 'notistack';
import { compileExpression } from '../expression';
import { set } from 'lodash-es';
import { FormItem, FormItemType } from '../type';
import { useDataSourceStore } from '../dataSource/store';

export const actionOptions = [
  {
    value: ActionType.CONTROL_COMPONENT,
    label: '控制组件',
  },
  {
    value: ActionType.RUN_SCRIPT,
    label: '运行脚本',
  },
  {
    value: ActionType.NOTIFY,
    label: '通知',
  },
  {
    value: ActionType.NAVIGATION,
    label: '跳转',
  },
  {
    value: ActionType.RUN_QUERY,
    label: '执行查询',
  },
];

export const actionOptionsSchema: Record<string, FormItem[]> = {
  [ActionType.RUN_SCRIPT]: [
    {
      type: FormItemType.EDITOR,
      field: 'action.options.sourceCode',
      label: '代码',
    },
  ],
  [ActionType.NOTIFY]: [
    {
      type: FormItemType.EDITOR,
      field: 'action.options.notifyContent',
      label: '通知内容',
      defaultValue: '这是一条消息通知',
    },
    {
      type: FormItemType.SELECT,
      field: 'action.options.notifyVariant',
      label: '通知类型',
      // 'default' | 'error' | 'success' | 'warning' | 'info'
      options: [
        {
          value: 'default',
          label: '默认',
        },
        {
          value: 'error',
          label: '错误',
        },
        {
          value: 'success',
          label: '成功',
        },
        {
          value: 'warning',
          label: '警告',
        },
        {
          value: 'info',
          label: '通知',
        },
      ],
    },
    {
      type: FormItemType.SELECT,
      field: 'action.options.notifyAnchorOrigin',
      label: '位置',
      options: [
        {
          label: '顶部中间',
          value: 'top-center',
        },
        {
          label: '顶部偏左',
          value: 'top-left',
        },
        {
          label: '顶部偏右',
          value: 'top-right',
        },
        {
          label: '底部偏左',
          value: 'bottom-left',
        },
        {
          label: '底部中间',
          value: 'bottom-center',
        },
        {
          label: '底部偏右',
          value: 'bottom-right',
        },
      ],
    },
    {
      type: FormItemType.SWITCH,
      field: 'action.options.notifyHideIconVariant',
      label: '隐藏图标',
    },
  ],
  [ActionType.NAVIGATION]: [
    {
      type: FormItemType.INPUT,
      field: 'action.options.navigationLink',
      label: '跳转链接',
    },
    {
      type: FormItemType.SELECT,
      field: 'action.options.navigationType',
      label: '跳转方式',
      options: [
        {
          value: '_blank',
          label: '新标签页',
        },
        {
          value: '_self',
          label: '当前页面',
        },
        {
          value: '_parent',
          label: '父框架',
        },
        {
          value: '_top',
          label: '顶层框架',
        },
      ],
    },
    {
      type: FormItemType.EDITOR,
      field: 'action.options.navigationFeature',
      label: '特性参数',
    },
  ],
  [ActionType.RUN_QUERY]: [
    {
      type: FormItemType.SELECT,
      field: 'action.options.runQueryId',
      label: '查询',
      options: () => {
        const queries = useDataSourceStore.getState().queries;
        return Object.keys(queries).map((queryId) => ({
          value: queryId,
          label: queryId,
        }));
      },
    },
  ],
};

const methodApi = {
  setStates: (id, states, merge = true) => {
    useStatesStore.getState().setState(id, states, merge);
  },
};

export const eventDeps = {};
const excludeResolveOptions = ['sourceCode'];
// 处理动作选项中的表达式
const resolveOptions = (event) => {
  const options = get(event, 'action.options');
  const expressionRegExp = /\{\{([\s\S]*?)\}\}/;
  const processedOptions = {};
  deepMap(options, (value, key, path) => {
    if (excludeResolveOptions.includes(path.join('.'))) {
      return;
    }
    if (typeof value !== 'string' || !expressionRegExp.test(value)) {
      return;
    }
    const [returnValue, fieldDeps] = compileExpression(value);
    set(processedOptions, path, returnValue);
    eventDeps[[event.id, event.eventId, ...path].join('.')] = fieldDeps;
  });
  return merge({}, options, processedOptions);
};

const processControlComponentAction = ({
  id,
  eventId,
  type,
  action,
  processedOptions: options,
}) => {
  if (!options.target || !options.method) {
    return {
      ...action,
    };
  }
  const method = getComponentMethods(options.target)[options.method]?.callback;
  const context = {
    target: options.target,
    source: id,
    self: options.target,
    eventId,
    eventType: type,
    options,
    api: makeReadOnly(methodApi),
  };
  const callback = () => {
    return method(context);
  };
  return {
    ...action,
    callback,
  };
};

const processRunScriptAction = ({
  id,
  eventId,
  type,
  action,
  processedOptions: options,
}) => {
  const { sourceCode } = options;
  const callback = () => {
    const returnValue = compileExpression(sourceCode);
  };

  return {
    ...action,
    callback,
  };
};

const processNotifyAction = ({ action, processedOptions: options }) => {
  const {
    notifyContent,
    notifyVariant,
    notifyHideIconVariant,
    notifyAnchorOrigin,
  } = options;

  const origins = notifyAnchorOrigin.split('-');

  const anchorOrigin = {
    vertical: origins[0],
    horizontal: origins[1],
  };

  const callback = () => {
    enqueueSnackbar(notifyContent, {
      hideIconVariant: notifyHideIconVariant,
      variant: notifyVariant,
      anchorOrigin,
    });
  };

  return {
    ...action,
    callback,
  };
};

const processNavigationAction = ({ action, processedOptions: options }) => {
  const { navigationLink, navigationType, navigationFeature } = options;

  let feature = '';
  if (navigationFeature) {
    const sandbox = new Sandbox({ mode: 'expression' });
    sandbox.init({});
    const featureObj = sandbox.exec(navigationFeature);
    feature = Object.keys(featureObj)
      .map((key) => {
        const value = featureObj[key];
        return `${key}=${value}`;
      })
      .join(',');
  }
  const callback = () => {
    window.open(navigationLink, navigationType, feature);
  };

  return {
    ...action,
    callback,
  };
};

export const processRunQueryAction = ({ action }) => {
  const { options } = action;
  const queryId = options.runQueryId;
  const callback = () => {
    const queryHandler = useDataSourceStore.getState().queryHandlers[queryId];
    queryHandler?.();
  };
  return {
    ...action,
    callback,
  };
};

export const processAction = ({ id, eventId, type, action }) => {
  let processedAction = action;
  const processedOptions = resolveOptions({ id, eventId, type, action });
  switch (action.type) {
    case ActionType.CONTROL_COMPONENT:
      processedAction = processControlComponentAction({
        id,
        eventId,
        type,
        action,
        processedOptions,
      });
      break;
    case ActionType.RUN_SCRIPT:
      processedAction = processRunScriptAction({
        id,
        eventId,
        type,
        action,
        processedOptions,
      });
      break;
    case ActionType.NOTIFY:
      processedAction = processNotifyAction({ action, processedOptions });
      break;
    case ActionType.NAVIGATION:
      processedAction = processNavigationAction({ action, processedOptions });
      break;
    case ActionType.RUN_QUERY:
      processedAction = processRunQueryAction({ action });
      break;
    default:
      console.warn('unsupported action type', action.type);
      break;
  }
  return processedAction;
};

export const getActionDefaultOptions = (mountType, action) => {
  const componentInfo = useComponentStore.getState()[mountType];
  const { schema } = mountType;
  let options: any = {};
  switch (action.type) {
    case ActionType.RUN_SCRIPT:
      options = {
        sourceCode: 'console.log("hello there")',
      };
      break;
    case ActionType.CONTROL_COMPONENT:
      options = {};
    default:
      break;
  }

  return options;
};
