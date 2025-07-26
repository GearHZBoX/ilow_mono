import Switch from '@mui/material/Switch';
import React from 'react';

const SwitchWidget = props => {
  const { value, onChange, ...remain } = props;

  return (
    <Switch size='small' checked={value} onChange={e => onChange(e.target.checked)} {...remain} />
  )
}

export default SwitchWidget;