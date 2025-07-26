import React from 'react';
import { ComponentSchema } from '../type';

const ITemplate = (props) => {
  const {} = props;

  return <></>;
};

const schema: ComponentSchema = {
  type: 'template',
  name: 'template',
  attributes: [
    {
      category: 'content',
      key: 'value',
      name: '值',
      widget: 'editor',
      defaultValue: '',
      widgetProps: {},
    },
  ],
  layout: {
    width: 1,
    height: 5,
  },
  events: [],
  methods: [],
};

Object.assign(ITemplate, { schema });

export default ITemplate;
