import React from 'react';
import ReactMarkdown from 'react-markdown';
import { ComponentSchema, FormItemType } from '../../type';
import remarkGfm from 'remark-gfm';
import rehypeSanitize from 'rehype-sanitize';
import { Box } from '@mui/material';

const IText = (props) => {
  const { value, margin, padding } = props;

  return (
    <Box
      sx={{
        margin,
        padding,
      }}
    >
      <ReactMarkdown
        skipHtml={true}
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeSanitize]}
        urlTransform={
          (href: string) => (href.startsWith('http') ? href : undefined) // 禁止 javascript: 链接
        }
      >
        {value}
      </ReactMarkdown>
    </Box>
  );
};

const schema: ComponentSchema = {
  type: 'text',
  name: '文本',
  layout: {
    width: 2,
    height: 6,
  },
  attributes: [
    {
      category: 'content',
      key: 'value',
      name: '值',
      widget: 'editor',
      defaultValue: `**你好!** {{current_user.username || '游客'}} *这里是ilowent*`,
      previewValue: '你好,这里是ilowent',
      widgetProps: {
        lang: 'markdown',
      },
    },
  ],
  methods: [
    {
      type: 'setValue',
      name: '设置值',
      optionSchema: [
        {
          field: 'textValue',
          label: '值',
          type: FormItemType.EDITOR,
        },
      ],
      handler(context) {
        context.api.setStates(context.self, {
          value: context.options.textValue,
        });
      },
    },
  ],
};

Object.assign(IText, { schema });

export default IText;
