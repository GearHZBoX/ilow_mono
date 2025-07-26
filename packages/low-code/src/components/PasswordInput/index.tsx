import { Visibility, VisibilityOff } from '@mui/icons-material';
import { InputAdornment, TextField } from '@mui/material';
import React, { useMemo } from 'react';
import { FC, useCallback, useState } from 'react';

interface IProps {
  value?: String;
  onChange?: (val: string) => void;
  privateMode?: boolean;
  onClickSuffix?: () => void;
  [index: string]: any;
}

const PasswordInput: FC<IProps> = (props) => {
  const { onChange, privateMode, value, onClickSuffix, ...remain } = props;

  const [_value, _setValue] = useState('');
  const [_privateMode, _setPrivateMode] = useState(true);

  const handleChange = useCallback(
    (e) => {
      if (onChange) {
        onChange(e);
      }
      _setValue(e.target.value);
    },
    [onChange],
  );

  const fieldType = useMemo(() => {
    const flag = privateMode === undefined ? _privateMode : privateMode;
    if (flag) {
      return 'password';
    }
    return 'text';
  }, [privateMode, _privateMode]);

  return (
    <TextField
      type={fieldType}
      value={value === undefined ? _value : value}
      onChange={handleChange}
      slotProps={{
        input: {
          endAdornment: (
            <InputAdornment
              position="end"
              sx={{
                cursor: 'pointer',
              }}
              onClick={() => {
                _setPrivateMode(!_privateMode);
                onClickSuffix?.();
              }}
            >
              {fieldType === 'text' ? (
                <VisibilityOff fontSize="small" />
              ) : (
                <Visibility fontSize="small" />
              )}
            </InputAdornment>
          ),
        },
      }}
      {...remain}
    />
  );
};

export default PasswordInput;
