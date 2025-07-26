import { Box, TextField, ToggleButton, Typography } from '@mui/material';
import React from 'react';
import { useEffect } from 'react';
import { useState } from 'react';
import { InsHTMLAttributes } from 'react';
import styles from './index.scss';

interface WithClickToEditProps<T> {
  editorProps: T & InsHTMLAttributes<any>;
  value: any;
  onChange: (value: any) => void;
}

export const withClickToEdit = <T, U>(
  Component: React.ComponentType<T>,
): React.ComponentType<WithClickToEditProps<T>> => {
  return (props) => {
    const { editorProps, value, onChange } = props;
    const [_value, _setValue] = useState(value);
    const [editing, setEditing] = useState(false);
    useEffect(() => {
      _setValue(value);
    }, [value]);
    return (
      <Box
        onClick={() => {
          setEditing(true);
        }}
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          height: '100%',
          flex: 1,
        }}
        className={styles['cte']}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            onChange(_value);
            setEditing(false);
          }
        }}
      >
        {!editing && (
          <Box display={'flex'} justifyContent={'center'}>
            <ToggleButton
              sx={{
                fontSize: 12,
                border: 'none',
                height: '100%',
                padding: '0 5px',
              }}
              size="small"
              value={value}
            >
              {value}
            </ToggleButton>
          </Box>
        )}
        {editing && (
          <Box>
            <Component
              onBlur={() => {
                onChange(_value);
                setEditing(false);
              }}
              value={_value}
              onChange={(e) => _setValue(e.target.value)}
              autoFocus
              {...editorProps}
            />
          </Box>
        )}
      </Box>
    );
  };
};

export const InputCTE = withClickToEdit(TextField);
