import React from "react";
import { Button } from 'ilow-lib';
import styles from './index.scss';

const MyButton = props => {
  const { text, click, variant, disabled, size, color, loading } = props;

  return (
    <Button
      onClick={click}
      variant={variant}
      disabled={disabled}
      size={size}
      color={color}
      loading={loading}
      style={{
        width: '100%',
        height: '100%',
        padding: 0,
        minWidth: 0,
      }}
      className={styles['my-button']}
    >
      {text}
    </Button>
  );
}

Object.assign(MyButton, {
  schema: {
    name: '本地按钮',
    type: 'my_button',
    attributes: [
      {
        key: 'text',
        widget: 'editor',
        name: '文本',
        accept: 'string',
        defaultValue: '按钮',
        widgetProps: {
          tipProps: {
            titles: ['text', '字符串'],
            description: '按钮展示的文本',
            example: '{{ button1.size }}'
          }
        },
      },
      {
        key: 'variant',
        widget: 'select',
        name: '类型',
        defaultValue: 'contained',
        widgetProps: {
          options: [
            {
              value: 'contained',
              label: '实心',
            },
            {
              value: 'outlined',
              label: '空心',
            },
            {
              value: 'text',
              label: '文字',
            }
          ]
        }
      },
      {
        key: 'size',
        widget: 'select',
        name: '尺寸',
        defaultValue: 'medium',
        widgetProps: {
          options: [
            {
              value: 'small',
              label: '小',
            },
            {
              value: 'medium',
              label: '中',
            },
            {
              value: 'large',
              label: '大',
            }
          ]
        }
      },
      {
        key: 'color',
        widget: 'select',
        name: '颜色',
        defaultValue: 'primary',
        widgetProps: {
          options: [
            {
              value: 'primary',
              label: '主色',
            },
            {
              value: 'secondary',
              label: '副色',
            },
            {
              value: 'success',
              label: '成功',
            },
            {
              value: 'info',
              label: '提醒',
            },
            {
              value: 'warning',
              label: '警告',
            },
            {
              value: 'error',
              label: '错误',
            },
          ]
        }
      },
      {
        key: 'disabled',
        widget: 'switch',
        name: '禁用',
        defaultValue: false,
      },
      {
        key: 'loading',
        widget: 'switch',
        name: '加载中',
        defaultValue: false,
      },
    ],
    events: [
      {
        type: 'click',
        name: '点击',
      }
    ],
    methods: [
      {
        type: 'setContent',
        name: '设置内容',
        optionSchema: [
          {
            type: 'editor',
            field: 'content',
            label: '内容',
          }
        ],
        handler: (context) => {
          const { self, api, options } = context;
          api.setStates(self, { text: options.content });
        }
      }
    ],
    layout: {
      width: 1,
      height: 5,
      minHeight: 4,
      aspectRatio: 2,
    },
  },
})

export default MyButton;