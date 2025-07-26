import {
  Box,
  FormControl,
  FormControlLabel,
  Checkbox as MUICheckBox,
} from '@mui/material';
import React from 'react';
import { ComponentSchema, FormItemType } from '../../type';
import { map } from 'lodash-es';
import { useCallback } from 'react';

const Checkbox = (props) => {
  const { onChange, margin, padding, options, value, direction, size } = props;

  const handleChange = useCallback(
    (val) => {
      const newValue = new Set(value);
      if (val.checked) {
        newValue.add(val.value);
      } else {
        newValue.delete(val.value);
      }
      onChange([...newValue]);
    },
    [onChange, value],
  );

  return (
    <FormControl
      sx={{
        display: 'flex',
        flexDirection: direction,
        flexWrap: 'wrap',
        margin,
        padding,
      }}
    >
      {map(options, (option) => {
        return (
          <FormControlLabel
            key={option.value}
            control={
              <MUICheckBox
                size={size}
                checked={value?.includes(option.value)}
                required={!!option.required}
                onChange={(_, checked) =>
                  handleChange({ value: option.value, checked })
                }
              ></MUICheckBox>
            }
            label={option.label}
          />
        );
      })}
    </FormControl>
  );
};

const schema: ComponentSchema = {
  name: '复选框',
  type: 'checkbox',
  layout: {
    width: 3,
    height: 5,
  },
  attributes: [
    {
      category: 'content',
      key: 'value',
      name: '值',
      defaultValue: `{{ ['option1'] }}`,
      previewValue: ['option'],
      widget: 'editor',
      accept: 'array',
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
  ],
  events: [
    {
      type: 'onChange',
      name: '值变更',
      bindState: 'value',
    },
  ],
  methods: [
    {
      type: 'setValue',
      name: '设置值',
      optionSchema: [
        {
          field: 'checkbox.value',
          label: '值',
          type: FormItemType.EDITOR,
        },
      ],
      handler(context) {
        context.api.setStates(context.self, {
          value: context.options.checkbox.value,
        });
      },
    },
  ],
};

Object.assign(Checkbox, { schema });

export default Checkbox;
