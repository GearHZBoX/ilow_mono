import React from 'react';
import { ComponentSchema, FormItemType } from '../../type';
import { FormControl, Radio, RadioGroup } from '@mui/material';
import { FormControlLabel } from '@mui/material';
import { map, size } from 'lodash-es';

const IRadio = (props) => {
  const { options, value, size, onChange, margin, padding, direction } = props;

  return (
    <FormControl
      sx={{
        margin,
        padding,
      }}
    >
      <RadioGroup row={direction == 'row'}>
        {map(options, (option) => {
          return (
            <FormControlLabel
              key={option.value}
              control={
                <Radio
                  size={size}
                  value={option.value}
                  checked={option.value === value}
                  required={!!option.required}
                  onChange={(_, checked) => {
                    onChange(option.value);
                  }}
                ></Radio>
              }
              label={option.label}
            />
          );
        })}
      </RadioGroup>
    </FormControl>
  );
};

const schema: ComponentSchema = {
  type: 'radio',
  name: '单选框',
  attributes: [
    {
      category: 'content',
      key: 'value',
      name: '值',
      widget: 'editor',
      defaultValue: 'option1',
      previewValue: 'option',
    },
    {
      category: 'content',
      key: 'options',
      name: '选项',
      defaultValue: [
        {
          value: 'option1',
          label: '选项一',
        },
        {
          value: 'option2',
          label: '选项二',
        },
        {
          value: 'option3',
          label: '选项三',
        },
      ],
      previewValue: [
        {
          value: 'option',
          label: '选项',
        },
      ],
      widget: 'list',
      widgetProps: {
        mainField: 'value',
        initValue: {
          value: 'newOption${inc}',
          label: '新选项',
        },
        fields: [
          {
            field: 'value',
            label: '值',
            widget: 'editor',
          },
          {
            field: 'label',
            label: '标签',
            widget: 'editor',
          },
          {
            field: 'required',
            label: '必填',
            widget: 'switch',
          },
        ],
      },
    },
    {
      category: 'appearance',
      key: 'direction',
      name: '排列方向',
      widget: 'buttons',
      defaultValue: 'row',
      widgetProps: {
        options: [
          {
            value: 'row',
            label: '水平',
          },
          {
            value: 'column',
            label: '纵向',
          },
        ],
      },
    },
    {
      category: 'appearance',
      key: 'size',
      name: '尺寸',
      widget: 'buttons',
      defaultValue: 'small',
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
          },
        ],
      },
    },
  ],
  layout: {
    width: 3,
    height: 5,
  },
  events: [
    {
      type: 'onChange',
      name: '值改变',
      bindState: 'value',
    },
  ],
  methods: [
    {
      type: 'setValue',
      name: '设置值',
      optionSchema: [
        {
          field: 'radio.value',
          label: '值',
          type: FormItemType.EDITOR,
        },
      ],
      handler(context) {
        context.api.setStates(context.self, {
          value: context.options.radio.value,
        });
      },
    },
  ],
};

Object.assign(IRadio, { schema });

export default IRadio;
