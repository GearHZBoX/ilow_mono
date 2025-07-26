import React, { ElementType } from "react";
import { renderToString } from "react-dom/server";
// import {WaterfallEntry} from "./waterfall";
import { WaterfallEntry } from '../../../../../low-code/src/pages/waterfall/ssr';

function render<P extends any = any>(Component: ElementType<P>, props?: P) {
  // @ts-ignore
  const html = renderToString(<Component {...(props || {})} />);
  return html;
}

export default {
  waterfall: (props) => {
    return render(WaterfallEntry, props);
  },
}