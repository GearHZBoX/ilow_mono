import { autocompletion, Completion, CompletionContext, CompletionResult, CompletionSource } from "@codemirror/autocomplete";
import { getExpressionContext } from "../expression";
import { compact, get } from "lodash-es";
import { snippets, javascript, javascriptLanguage } from "@codemirror/lang-javascript";
import { localCompletionSource } from "@codemirror/lang-javascript";
import { CSSProperties } from "react";
import { EditorView } from "@uiw/react-codemirror";

// @ts-ignore
export const commonTheme = EditorView.theme({
    "&": {
      fontSize: "12px", // 基础字体大小
    },
    ".cm-content": {
      fontFamily: "'JetBrains Mono', monospace",
      fontSize: "11px", // 内容区字体大小
      lineHeight: '18px',
    },
    ".cm-gutters": {
      fontSize: "8px", // 行号区字体大小
    },
    ".cm-mustache": {
      backgroundColor: 'rgba(186,239,205, .4)',
      borderRadius: 2,
      padding: '0 2px',
    },
    ".cm-mustache-error": {
      backgroundColor: 'rgba(250,219,222, .4)',
      borderRadius: 2,
      padding: '0 2px',
    },
    ".cm-activeLine.cm-line": {
      backgroundColor: 'transparent',
    },
  })


const generateMustachCompletionOptions = (prefix: string, data:any = {}): Completion[] => {
  let result: Completion[] = [];
  if (!prefix.includes('.')) {
    result = Reflect.ownKeys(data).map((key: any) => {
      const value = data[key];
      if (typeof value === 'object') {
        return {
          label: `${key}.`,
          boost: 20,
        }
      }
      return {
        label: key ,
        boost: 20,
      }
    });
  } else {
    const lastPeriod = prefix.lastIndexOf('.');
    const path = prefix.substring(0, lastPeriod);
    const field = prefix.endsWith('.') ? '' :  prefix.substring(lastPeriod + 1);
    const pathValue = get(data, path);
    if (typeof pathValue === 'object' && !(field in pathValue)) {
      result = compact(Reflect.ownKeys(pathValue).map((key) => {
        if (typeof key !== 'string') {
          return;
        }
        const value = pathValue[key];
        return {
          label: `${path}.${key}`,
          displayLabel: key,
          boost: 20,
        }
      }));
    }
  }

  const currentValue = get(data, prefix);
  
  return result.filter(completion => completion.label.startsWith(prefix));
}

export const mustacheCompletion: CompletionSource = (context) => {
  // 获取光标位置前后的文本
  const textBefore: string = context.state.sliceDoc(0, context.pos);
  const textAfter: string = context.state.sliceDoc(context.pos); 

  // 检查是否在 {{ }} 内部
  const lastOpen = textBefore.lastIndexOf("{{");
  const nextClose = textAfter.indexOf("}}");
  
  // 不在 {{}} 内则返回 null
  if (lastOpen === -1 || nextClose === -1) return null;
  
  // 检查光标是否在 {{ 和 }} 之间
  if (context.pos < lastOpen + 2 || context.pos > context.pos + nextClose) {
    return null;
  }

  const prefixPos = Math.max(lastOpen + 2, textBefore.lastIndexOf(' ')+ 1);
  const prefix = textBefore.substring(prefixPos);

  const extraApi = {
    // JSON: {
    //   stringify: null,
    //   parse: null,
    // }
  }
  const options = generateMustachCompletionOptions(prefix, { ...getExpressionContext(), ...extraApi });


  // console.log('sni', snippets)
  // 返回 {{}} 内部的补全选项
  return {
    from: prefixPos,
    to: context.pos,
    validFor: /^\w*$/,
    options: [
      ...options,
      ...snippets,
      ...(localCompletionSource(context)?.options || [])
    ],
  };
}

export const mustacheAutocomplete = autocompletion(
  {
    override: [mustacheCompletion],
    activateOnTyping: true,
    activateOnCompletion: (completion) => {
      return true
    },
  }
)