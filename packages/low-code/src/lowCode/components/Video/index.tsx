import { Box } from '@mui/material';
import React from 'react';
import { ComponentSchema, FormItemType } from '../../type';

const Video = (props) => {
  const { source, autoPlay, controls, loop, muted, margin, padding } = props;

  return (
    <Box
      sx={{
        overflow: 'hidden',
      }}
    >
      <video
        src={source}
        style={{
          width: '100%',
          height: '100%',
          margin,
          padding,
        }}
        controls={controls}
        autoPlay={autoPlay}
        loop={loop}
        muted={muted}
      />
    </Box>
  );
};

const schema: ComponentSchema = {
  type: 'video',
  name: '视频',
  attributes: [
    {
      category: 'content',
      key: 'source',
      name: '视频源',
      widget: 'editor',
      defaultValue: 'https://cdn.pixabay.com/video/2024/09/21/232538_small.mp4',
    },
    {
      category: 'interaction',
      key: 'autoPlay',
      name: '自动播放',
      widget: 'switch',
      defaultValue: true,
    },
    {
      category: 'interaction',
      key: 'loop',
      name: '循环播放',
      widget: 'switch',
      defaultValue: true,
    },
    {
      category: 'interaction',
      key: 'controls',
      name: '控制台',
      widget: 'switch',
      defaultValue: true,
    },
    {
      category: 'interaction',
      key: 'muted',
      name: '静音',
      widget: 'switch',
      defaultValue: false,
    },
  ],
  layout: {
    width: 3,
    height: 20,
  },
  events: [],
  methods: [
    {
      type: 'setSource',
      name: '设置URL',
      optionSchema: [
        {
          field: 'videoSource',
          label: 'URL',
          type: FormItemType.EDITOR,
        },
      ],
      handler(context) {
        context.api.setStates(context.self, {
          source: context.options.videoSource,
        });
      },
    },
  ],
};

Object.assign(Video, { schema });

export default Video;
