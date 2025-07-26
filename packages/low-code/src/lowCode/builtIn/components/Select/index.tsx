import React from "react";
import { useCallback } from "react";
import { Select as MUISelect } from '@mui/material';
import { MenuItem } from "@mui/material";
import { useShallowMemo } from "../../../hooks/common";

const Select = (props) => {

  const { value, onChange, options, ...remain } = props;

  const handleChange = useCallback((e) => {
    onChange(e.target.value);
  }, [onChange]);

  const menuItems = useShallowMemo(() => options.map(item => (
    <MenuItem key={item.value} value={item.value}>{item.label}</MenuItem>
  )), [options]);

  return (
    <MUISelect
      fullWidth
      style={{ height: '30px', fontSize: '11px' }}
      size='small'
      MenuProps={{
        sx: {
          '& .MuiMenuItem-root': {
            fontSize: '11px'
          }
        }
      }}
      value={value}
      onChange={handleChange}
      {...remain}
    >
      {menuItems}
    </MUISelect>
  )
}

export default Select;