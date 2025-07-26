import Button from './Button';
import Paper from './Paper';
import Input from './Input';
import {
  contextMenuWrapper,
  domRecordWrapper,
  dragWrapper,
  dropWrapper,
  eventSealWrapper,
  eventsWrapper,
  gridLayerWrapper,
  interLayerWrapper,
  statesWrapper,
  withErrorBoundary,
  withManualFresh,
  withPropagationControl,
  withXSSProtector,
} from './wrappers';
import Container from './Container';
import Code from './Code';
import { commonSchema } from './commonSchema';
import Select from './Select';
import Checkbox from './Checkbox';
import IText from './Text';
import IImage from './Image';
import Video from './Video';
import IRadio from './Radio';
import Mind from './Mind';

const wrapperMap = {
  edit: [
    withErrorBoundary,
    withXSSProtector,
    withManualFresh,
    interLayerWrapper,
    withPropagationControl,
    eventSealWrapper,
    dragWrapper,
    domRecordWrapper,
    eventsWrapper,
    contextMenuWrapper,
    gridLayerWrapper,
    statesWrapper,
    withErrorBoundary,
  ],
  publish: [
    withErrorBoundary,
    withXSSProtector,
    interLayerWrapper,
    eventsWrapper,
    gridLayerWrapper,
    statesWrapper,
    withErrorBoundary,
  ],
  preview: [
    withErrorBoundary,
    withXSSProtector,
    interLayerWrapper,
    eventsWrapper,
    gridLayerWrapper,
    statesWrapper,
    withErrorBoundary,
  ],
};

const wrapperList: any[] = wrapperMap[window.__MODE__ || 'edit'];

const Components = {
  text: {
    Component: IText,
    RawComponent: IText,
    type: 'text',
    schema: (IText as any).schema,
  },
  input: {
    Component: Input,
    RawComponent: Input,
    type: 'input',
    schema: (Input as any).schema,
  },
  button: {
    Component: Button,
    RawComponent: Button,
    type: 'button',
    schema: (Button as any).schema,
  },
  // paper: {
  //   Component: Paper,
  //   RawComponent: Paper,
  //   type: 'paper',
  //   schema: (Paper as any).schema,
  // },
  select: {
    Component: Select,
    RawComponent: Select,
    type: 'select',
    schema: (Select as any).schema,
  },
  radio: {
    Component: IRadio,
    RawComponent: IRadio,
    type: 'radio',
    schema: (IRadio as any).schema,
  },
  checkbox: {
    Component: Checkbox,
    RawComponent: Checkbox,
    type: 'checkbox',
    schema: (Checkbox as any).schema,
  },
  code: {
    Component: Code,
    RawComponent: Code,
    type: 'code',
    schema: (Code as any).schema,
  },
  container: {
    Component: Container,
    RawComponent: Container,
    type: 'container',
    schema: (Container as any).schema,
  },
  image: {
    Component: IImage,
    RawComponent: IImage,
    type: 'image',
    schema: (IImage as any).schema,
  },
  video: {
    Component: Video,
    RawComponent: Video,
    type: 'video',
    schema: (Video as any).schema,
  },
  // mind: {
  //   Component: Mind,
  //   RawComponent: Mind,
  //   type: Mind.schema.type,
  //   schema: Mind.schema,
  // },
};

export function processComponentInfo(info) {
  wrapperList.forEach((wrapper) => {
    info.Component = wrapper(info.Component);
  });
  const schema = info.schema;
  schema.attributes.push(...commonSchema.attributes!);
  return info;
}

function process() {
  Object.values(Components).forEach(processComponentInfo);
}

process();

export default Components;
