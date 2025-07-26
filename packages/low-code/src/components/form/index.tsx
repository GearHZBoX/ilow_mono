import { useFormik } from 'formik';
import {
  TextField,
  Select,
  MenuItem,
  Switch,
  Typography,
  Box,
  Button,
  ButtonProps,
} from '@mui/material';
import React, { createContext, useState } from 'react';
import { get, keyBy, map, mapValues, set } from 'lodash-es';
import { useCallback } from 'react';
import { CSSProperties } from 'react';
import { useRef } from 'react';
import { useMemo } from 'react';
import * as Yup from 'yup';
import PasswordInput from '../PasswordInput';
import FunctionSandBox from '../../utils/sandbox/function';
import { deepMap } from '../../utils/common';
import styles from './index.scss';
import { ReactNode } from 'react';

export enum FormItemType {
  SELECT = 'select',
  INPUT = 'input',
  SWITCH = 'switch',
  PASSWD = 'password',
}

interface FormItem {
  type?: FormItemType;
  field?: string;
  label?: string;
  required?: boolean;
  validate?: (value, context) => boolean | string;
  render?: (
    formItem: FormItem,
    formik: ReturnType<typeof useFormik>,
  ) => ReactNode;
  defaultValue?: any;
  [index: string]: any;
}

const FormContext = createContext({ errors: {} });

function CommonLabel(props) {
  if (!props.label) {
    return props.children;
  }
  return (
    <div style={{ display: 'flex', alignItems: 'center', columnGap: 10 }}>
      <Typography
        fontSize={12}
        width={50}
        whiteSpace={'nowrap'}
        overflow={'hidden'}
        textOverflow={'ellipsis'}
      >
        {props.label}
      </Typography>
      <div style={{ flex: '1 1' }}>{props.children}</div>
    </div>
  );
}

function renderFormItem(item, formik, handleChange, errors, hideError) {
  const {
    type,
    field,
    label,
    options,
    labelId,
    size = 'small',
    hidden,
    render,
    onChange,
    _type,
    ...remain
  } = item;
  if (hidden) {
    return null;
  }
  if (typeof render === 'function') {
    return render(item, formik);
  }
  let formItem: any = null;
  const error = errors[field];
  let commonProps: any = {
    id: field,
    name: field,
    value: get(formik.values, field, ''),
    onChange: (e) => {
      handleChange(e, field);
      onChange?.(e, formik);
    },
    size,
    ...remain,
  };
  switch (type as FormItemType) {
    case FormItemType.INPUT:
      formItem = (
        <CommonLabel label={label}>
          <TextField {...commonProps} hiddenLabel fullWidth />
        </CommonLabel>
      );
      break;
    case FormItemType.SELECT:
      const children = map(options, ({ value, label }) => (
        <MenuItem key={value} value={value}>
          {label}
        </MenuItem>
      ));
      commonProps.children = children;
      formItem = (
        <CommonLabel label={label}>
          <Select
            style={{ height: '30px', fontSize: '11px' }}
            {...commonProps}
            hiddenLabel
            fullWidth
            MenuProps={{
              sx: {
                '& .MuiMenuItem-root': {
                  fontSize: '12px',
                },
              },
            }}
          />
        </CommonLabel>
      );
      break;
    case FormItemType.SWITCH:
      formItem = (
        <CommonLabel label={label}>
          <Switch {...commonProps} />
        </CommonLabel>
      );
      break;
    case FormItemType.PASSWD:
      formItem = (
        <CommonLabel label={label}>
          <PasswordInput {...commonProps} hiddenLabel fullWidth />
        </CommonLabel>
      );
      break;
    default:
      break;
  }

  if (hideError) {
    return formItem;
  }

  return (
    <Box>
      {formItem}
      {error && (
        <Typography
          sx={{ pl: label ? '50px' : 0 }}
          fontSize={12}
          variant="subtitle2"
          color="error"
        >
          {error}
        </Typography>
      )}
    </Box>
  );
}

// 在这里的字段的对应函数不会在 compileSchema 阶段执行
const functionKeys = ['render', 'onChange', 'validate'];

// 预处理 schema ,包括表达式和动态函数
function compileSchema(raw, values) {
  const sandbox = new FunctionSandBox({
    mode: 'expression',
  });
  const context = {
    formValues: values,
  };
  sandbox.init(context);

  const expressionRegExp = /\{\{([\s\S]*?)\}\}/gi;

  const result = deepMap(raw, (value: any, key) => {
    if (typeof value === 'function' && !functionKeys.includes(key)) {
      return value(values);
    }
    if (typeof value !== 'string') {
      return value;
    }
    const trimValue = value.trim();
    let match: RegExpExecArray | null = null;
    let returnValue = trimValue;
    const expressionRecords: any[] = [];
    while ((match = expressionRegExp.exec(trimValue)) !== null) {
      const expression = match[1];
      const expressionWithBracket = match[0];
      const expressionReturn = sandbox.exec(expression);
      if (expressionWithBracket.length === trimValue.length) {
        returnValue = expressionReturn;
        break;
      }
      expressionRecords.push({
        expression,
        expressionWithBracket,
        expressionReturn,
        index: match.index,
      });
    }
    if (expressionRecords.length) {
      expressionRecords.reverse().forEach((record) => {
        const prefixStr = returnValue.substring(0, record.index);
        const sufixStr = returnValue.substring(
          record.index + record.expressionWithBracket.length,
          returnValue.length,
        );
        returnValue = prefixStr + record.expressionReturn + sufixStr;
      });
    }
    expressionRegExp.lastIndex = 0;
    return returnValue;
  });

  result.items = result.items.flat();
  return result;
}

interface IProps {
  schema: { items: FormItem[] };
  initialValues?: any;
  onChange?: any;
  onSubmit?: any;
  size?: 'small' | 'medium';
  enableExpression?: boolean;
  submitButtonProps?: ButtonProps;
  resetButtonProps?: ButtonProps;
  control?: boolean;
  hideError?: boolean;
}

const _initialValue = {};

export const Form = ({
  schema,
  initialValues = _initialValue,
  onChange,
  onSubmit,
  size,
  enableExpression = true,
  resetButtonProps = {},
  submitButtonProps = {},
  control = true,
  hideError = false,
}: IProps) => {
  const currentFormikRef = useRef<typeof formik>(null);

  const validationSchema = useMemo(() => {
    const { items } = schema;
    const yupObj = mapValues(
      keyBy(items, 'field'),
      ({ required, min, max, label, validate }) => {
        let y = Yup.string();
        if (required) {
          if (typeof required === 'string') {
            y = y.required(required);
          } else {
            y = y.required(`请填写字段 ${label || ''}`);
          }
        }
        if (min > 0) {
          y = y.min(min, `至少需要${min}个字符`);
        }
        if (max > 0) {
          y = y.max(max, `最多${max}个字符`);
        }
        if (typeof validate === 'function') {
          // 自定义验证函数
          y = y.test({
            test: (value, context) => {
              let result = validate(value, currentFormikRef.current);
              if (typeof result === 'string') {
                result = context.createError({ message: result });
              }
              return result;
            },
          });
        }
        return y;
      },
    );
    return Yup.object().shape(yupObj);
  }, [schema]);

  const formik = useFormik({
    initialValues,
    onSubmit(values, formikHelpers) {
      onSubmit?.(values, formikHelpers);
    },
    validationSchema,
    validateOnChange: true,
  });

  currentFormikRef.current = formik;

  const handleChange = useCallback(
    (e, field) => {
      formik.handleChange(e);
      setTimeout(() => {
        // 获取到新的 formik 再onChange以获取最新的值
        onChange?.({ ...currentFormikRef.current!.values });
        formik.validateForm().then((res) => {
          if (res[field]) {
            setErrors({ ...errors, [field]: res[field] });
          } else {
            delete errors[field];
            setErrors(errors);
          }
        });
      });
    },
    [onChange, formik, formik.handleChange],
  );

  const finalSchema = useMemo(() => {
    if (!enableExpression) {
      return schema;
    }
    return compileSchema(schema, currentFormikRef.current!.values);
  }, [schema, enableExpression]);

  useMemo(() => {
    currentFormikRef.current!.setValues(initialValues, false);
  }, [initialValues]);

  const [errors, setErrors] = useState<any>({});

  return (
    <FormContext.Provider value={{ errors }}>
      <div className={styles.form} onKeyDown={(e) => e.stopPropagation()}>
        <form style={{ marginBottom: 0 }} onSubmit={(e) => e.preventDefault()}>
          {map(finalSchema?.items, (item) => {
            const labelId = `${item.field}-label`;
            const itemStyle: CSSProperties = {};
            return (
              <Box sx={{ mb: '15px' }} key={item.field || item.key}>
                {renderFormItem(
                  { ...item, labelId, size },
                  formik,
                  handleChange,
                  errors,
                  hideError,
                )}
              </Box>
            );
          })}
          {control && (
            <Box
              sx={{
                display: 'flex',
                flexDirection: 'row-reverse',
                columnGap: 2,
              }}
            >
              <Button
                onClick={async () => {
                  try {
                    const errs = await formik.validateForm();
                    setErrors(errs);
                    await formik.submitForm();
                  } catch (e) {
                    console.log('er', e);
                  }
                }}
                children="提交"
                type="submit"
                size={size}
                {...submitButtonProps}
              />
              <Button
                onClick={() => formik.resetForm()}
                type="reset"
                children="重置"
                size={size}
                {...resetButtonProps}
              />
            </Box>
          )}
        </form>
      </div>
    </FormContext.Provider>
  );
};

export default Form;
