import {
  generateSafeContext,
  getSchemaById,
  isDev,
  makeReadOnly,
} from '../misc';
import { resolveNodeDeps, useSchemaStore } from '../schema';
import { useStatesStore } from '../states';
import useGlobalStore from '../globalStore';
import { useDataSourceStore } from '../dataSource/store';
import { find, get, isEqual, pickBy, set } from 'lodash-es';
import globalBus from '../gobalBus';
import { ExpressionHost, GlobalChannel } from '../constant';
import { getNodeById } from '../schema/utils';
import WorkerSandbox from '../sandbox/worker';
import { useAppStore } from '../../appStore';
import FunctionSandBox from '../../utils/sandbox/function';

let compilingHost: any = null;

const expressionDependencies: any = {};

globalBus.subscribe(GlobalChannel.EDITOR_QUERY, (msg) => {
  if (msg.type === 'complete' || msg.type === 'begin') {
    const influencedDeps = pickBy(expressionDependencies, (depList) => {
      return depList.find(
        (item) => item.type === 'query' && item.id === msg.source,
      );
    });
    const paths = Object.keys(influencedDeps);
    for (let path of paths) {
      const [type, ...remain] = path.split('.');
      if (type === ExpressionHost.COMPONENT_STATE) {
        const nodeId = remain[0];
        resolveNodeDeps(getNodeById(nodeId));
      }
    }
  }
});

function getExtraContext() {
  const extraContext = {
    current_user: {},
  };

  // Object.defineProperties(extraContext, {
  //   theme: {
  //     get() {
  //       return useGlobalStore.getState().theme;
  //     },
  //   }
  // });

  Object.defineProperties(extraContext.current_user, {
    username: {
      get() {
        return useAppStore.getState().userInfo.username;
      },
    },
  });

  return extraContext;
}

let expressionContext: any = getExtraContext();
const expressionSandBox = new FunctionSandBox({ mode: 'expression' });
// const expressionSandBox = new WorkerSandbox({ mode: 'expression' });
let deps: any[] = [];

export function getExpressionContext() {
  return makeReadOnly(expressionContext);
}

export function updateExpressionContext() {
  const { plainSchema } = useSchemaStore.getState();
  const { queryHandlers, queries } = useDataSourceStore.getState();

  expressionContext = getExtraContext();
  Object.values(plainSchema).forEach((node: any) => {
    const schema = getSchemaById(node.id);
    const subContext = {};
    schema.attributes?.forEach((attri) => {
      const { key } = attri;
      Object.defineProperty(subContext, key, {
        get() {
          deps.push({ id: node.id, key });
          return useStatesStore.getState()[node.id]?.[key];
        },
      });
    });
    expressionContext[node.id] = subContext;
  });

  Object.values(queries).forEach((query: any) => {
    const subContext = {};
    function resolve(field) {
      const { type, path } = compilingHost;
      const dependencies = expressionDependencies[`${type}.${path}`];
      const newDependency = {
        type: 'query',
        id: query.id,
      };
      if (!find(dependencies, (dep) => isEqual(dep, newDependency))) {
        dependencies.push({
          type: 'query',
          id: query.id,
        });
      }
      return useDataSourceStore.getState().queries[query.id].api?.[field] || '';
    }
    Object.defineProperty(subContext, 'data', {
      get() {
        return resolve('data');
      },
    });
    Object.defineProperty(subContext, 'loading', {
      get() {
        return resolve('loading');
      },
    });
    expressionContext[query.id] = subContext;
  });

  const sandboxContext = generateSafeContext({
    ...expressionContext,
    window: null,
    fetch: null,
    document: null,
  });
  expressionSandBox.init(sandboxContext);
}

export function compileExpressionV2(expression, host) {
  compilingHost = host;
  const { type, path } = compilingHost;
  expressionDependencies[`${type}.${path}`] = [];
  const result = compileExpression(expression);
  return result;
}

export function compileExpression(expression: string) {
  try {
    deps = [];
    const expressionRegExp = /\{\{([\s\S]*?)\}\}/gi;
    let match: RegExpExecArray | null = null;
    let returnValue = expression;
    // 整个字符串为一个
    let isPure = false;
    const expressionRecords: any[] = [];
    while ((match = expressionRegExp.exec(expression)) !== null) {
      const exp = match[1];
      const expressionWithBracket = match[0];
      let expressionReturn = exp;
      let err;
      try {
        expressionReturn = expressionSandBox.exec(exp) || '';
      } catch (error) {
        if (isDev()) {
          console.error('compileExpression error', error);
        }
        // 执行失败返回空字符串
        expressionReturn = '';
        err = error;
      }
      expressionRecords.push({
        exp,
        expressionWithBracket,
        expressionReturn,
        index: match.index,
        err,
      });
      if (expressionWithBracket === match.input) {
        isPure = true;
        returnValue = expressionReturn;
        break;
      }
    }
    if (expressionRecords.length && !isPure) {
      expressionRecords.reverse().forEach((record) => {
        if (record.err) {
          return;
        }
        const prefixStr = returnValue.substring(0, record.index);
        const sufixStr = returnValue.substring(
          record.index + record.expressionWithBracket.length,
          returnValue.length,
        );
        returnValue = prefixStr + record.expressionReturn + sufixStr;
      });
    }
    expressionRegExp.lastIndex = 0;
    return [returnValue, [...deps], expressionRecords];
  } catch (error) {
    console.error('expression compile error', error);
    return [expression];
  } finally {
    deps = [];
  }
}

Object.defineProperty(window, '__EXP_CTX__', {
  get() {
    return expressionContext;
  },
});
Object.defineProperty(window, '__EXP_DEPS__', {
  get() {
    return expressionDependencies;
  },
});
