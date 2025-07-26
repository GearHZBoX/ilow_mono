import React from 'react';
import AsyncCodeEditor from '../../builtIn/components/CodeEditor/async';

const EditorWidget = (props) => {
  const { value, onChange, ...remain } = props;

  return (
    <AsyncCodeEditor
      value={String(value)}
      onChange={(e, val) => onChange(val)}
      {...remain}
      hideLineNo
      style={{
        maxHeight: '300px',
        overflow: 'auto',
      }}
    />
  );
};

export default EditorWidget;
