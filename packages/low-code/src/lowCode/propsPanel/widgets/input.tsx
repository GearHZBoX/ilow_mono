import React from "react";
import Input from '@mui/material/Input'
import TextField from '@mui/material/TextField';

const InputWidget = props => {
  const { value, onChange, ...remain } = props;

  return (
    <TextField
      autoComplete="off" 
      fullWidth 
      hiddenLabel 
      size="small" 
      value={value} 
      onChange={e => onChange(e.target.value)}
      slotProps={{
        input: {
          style: {
            height: '30px',
            fontSize: '11px'
          }
        }
      }}
      {...remain} 
     />
  );
}

export default InputWidget;