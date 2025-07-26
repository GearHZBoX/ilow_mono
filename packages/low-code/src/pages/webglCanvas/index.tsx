import { Box } from '@mui/material';
import React from 'react';
import { useState } from 'react';
import Form, { FormItemType } from '../../components/form';
import littlestTokyo from '../../assets/models/littlestTokyo.glb';
import xbot from '../../assets/models/Xbot.glb';
import { useMemo } from 'react';
import ModelDisplayers from '../../components/ModelsDisplayer';

const WebglCanvas = () => {
  const [modelURL, setModalURL] = useState(littlestTokyo);
  const initVal = useMemo(() => {
    return {
      url: littlestTokyo,
    };
  }, []);

  const models = useMemo(
    () => [
      {
        id: '0',
        url: modelURL,
      },
      {
        id: '1',
        url: modelURL,
      },
      {
        id: '2',
        url: modelURL,
      },
    ],
    [modelURL],
  );

  return (
    <Box>
      <Box mb={1}>
        <Form
          initialValues={initVal}
          submitButtonProps={{
            children: '加载',
            variant: 'contained',
            disableElevation: true,
          }}
          schema={{
            items: [
              {
                field: 'url',
                label: '模型链接',
                type: FormItemType.INPUT,
                required: true,
              },
            ],
          }}
          control
          onSubmit={(values) => {
            setModalURL(values.url);
          }}
        />
      </Box>
      <Box
        sx={{
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          height: '70vh',
          border: '1px solid var(--border-1)',
        }}
      >
        <ModelDisplayers models={models} />
      </Box>
    </Box>
  );
};

export default WebglCanvas;
