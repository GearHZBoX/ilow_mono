import MUIPaper from '@mui/material/Paper';
import React from 'react';

const Paper = (props) => {
  const { elevation, className, children, square, variant, margin, padding } =
    props;

  return (
    <MUIPaper
      style={{ height: '100%' }}
      elevation={elevation ?? undefined}
      className={className}
      square={square}
      variant={variant}
      sx={{
        padding,
        margin,
      }}
    >
      {children}
    </MUIPaper>
  );
};

Object.defineProperty(Paper, 'schema', {
  get() {
    return {
      name: '测试组件',
      type: 'paper',
      attributes: [
        {
          key: 'elevation',
          widget: 'select',
          name: 'elevation',
          type: 'property',
          defaultValue: 1,
          widgetProps: {
            options: [
              {
                label: 1,
                value: 1,
              },
              {
                label: 2,
                value: 2,
              },
              {
                label: 3,
                value: 3,
              },
            ],
          },
        },
        {
          key: 'square',
          widget: 'switch',
          name: '直角',
          type: 'property',
          defaultValue: false,
        },
        {
          key: 'variant',
          widget: 'select',
          name: '类型',
          type: 'property',
          defaultValue: 'elevation',
          widgetProps: {
            options: [
              {
                label: '立体',
                value: 'elevation',
              },
              {
                label: '平面',
                value: 'outlined',
              },
            ],
          },
        },
        {
          key: 'className',
          widget: 'input',
          name: 'css类名',
          type: 'property',
        },
      ],
      layout: {
        width: 2,
        height: 15,
        aspectRatio: 1,
      },
      hasSlot: true,
    };
  },
});

export default Paper;
