import { ComponentSchema } from '../type';

export const commonSchema: Partial<ComponentSchema> = {
  attributes: [
    {
      key: 'margin',
      name: '外边距',
      widget: 'buttons',
      defaultValue: '4px 6px',
      category: 'spacing',
      widgetProps: {
        options: [
          {
            value: '0',
            label: '无',
          },
          {
            value: '4px 6px',
            label: '正常',
          },
        ],
      },
    },
    {
      key: 'padding',
      name: '内边距',
      widget: 'buttons',
      defaultValue: '0',
      category: 'spacing',
      widgetProps: {
        options: [
          {
            value: '0',
            label: '无',
          },
          {
            value: '4px 6px',
            label: '正常',
          },
        ],
      },
    },
  ],
};
