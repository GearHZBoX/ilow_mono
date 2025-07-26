import { Box } from '@mui/material';
import React from 'react';
import { ComponentSchema, FormItemType } from '../../type';

const ratioMap = {
  fit: {
    width: '100%',
    height: '100%',
  },
  fitHeight: {
    width: 'auto',
    height: '100%',
  },
  fitWidth: {
    width: '100%',
    height: 'auto',
  },
};

const IImage = (props) => {
  const { source, ratio, radius, margin, padding, alt } = props;

  const imgStyle = ratioMap[ratio];

  return (
    <Box
      sx={{
        overflow: 'hidden',
        margin,
        padding,
      }}
    >
      <img
        src={source}
        alt={alt}
        style={{
          ...imgStyle,
          borderRadius: radius,
        }}
      />
    </Box>
  );
};

const schema: ComponentSchema = {
  type: 'image',
  name: '图片',
  layout: {
    width: 2,
    height: 14,
  },
  attributes: [
    {
      category: 'content',
      key: 'source',
      name: '图片源',
      widget: 'editor',
      defaultValue:
        'https://cdn.pixabay.com/photo/2022/03/30/22/05/easter-7101862_1280.jpg',
    },
    {
      category: 'content',
      key: 'alt',
      name: '替代文字',
      widget: 'editor',
      defaultValue: '图片加载失败',
    },
    {
      category: 'appearance',
      key: 'radius',
      name: '圆角',
      widget: 'buttons',
      defaultValue: '0',
      widgetProps: {
        options: [
          {
            value: '0',
            label: '否',
          },
          {
            value: '50%',
            label: '是',
          },
        ],
      },
    },
    {
      category: 'appearance',
      key: 'ratio',
      name: '比例',
      widget: 'select',
      defaultValue: 'fit',
      previewValue: 'fitWidth',
      widgetProps: {
        options: [
          {
            value: 'fit',
            label: '自适应',
          },
          {
            value: 'fitWidth',
            label: '宽度自适应',
          },
          {
            value: 'fitHeight',
            label: '高度自适应',
          },
        ],
      },
    },
  ],
  methods: [
    {
      type: 'setSource',
      name: '设置URL',
      optionSchema: [
        {
          field: 'imageSource',
          label: 'URL',
          type: FormItemType.EDITOR,
        },
      ],
      handler(context) {
        context.api.setStates(context.self, {
          source: context.options.imageSource,
        });
      },
    },
  ],
};

Object.assign(IImage, { schema });

export default IImage;
