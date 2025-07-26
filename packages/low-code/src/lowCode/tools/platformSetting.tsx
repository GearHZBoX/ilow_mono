import { Box } from '@mui/material';
import { FormItem, FormItemType } from '../type';
import React, { useCallback, useState } from 'react';
import { FormRender } from '../form';
import useGlobalStore from '../globalStore';
import { updateSite } from '../../api/site';
import { informError, informSuccess } from '../../utils/inform';
import styles from './index.scss';
import { isEqual } from 'lodash-es';
import { syncSite } from '../services/editor';

const formItems: FormItem[] = [
  {
    field: 'sitename',
    label: '站点名',
    required: true,
    type: FormItemType.INPUT,
  },
  {
    field: 'path',
    label: '站点路径',
    required: true,
    type: FormItemType.INPUT,
  },
];

const formSchema = {
  items: formItems,
};

const PlatformSetting = () => {
  const site = useGlobalStore((state) => state.site);
  const [loading, setLoading] = useState(false);

  const onSubmit = useCallback(
    async (values) => {
      setLoading(true);
      try {
        const result = (await updateSite(site._id, values)) as any;
        if (result.statusCode === 0) {
          informSuccess('修改成功');
          await syncSite(site._id);
        } else {
          informError(result.statusMessage);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    },
    [site._id],
  );

  const [formValues, setFormValues] = useState(site);

  const onChange = useCallback((val) => {
    setFormValues(val);
  }, []);

  return (
    <Box className={styles['platform-setting']}>
      <Box padding={1}>
        <FormRender
          schema={formSchema}
          initialValues={site}
          onSubmit={onSubmit}
          onChange={onChange}
          control
          size="small"
          submitButtonProps={{
            children: '保存',
            variant: 'contained',
            sx: {
              fontSize: 12,
            },
            disabled: isEqual(formValues, site),
            loading,
          }}
          resetButtonProps={{
            sx: {
              display: 'none',
            },
          }}
        />
      </Box>
    </Box>
  );
};

export default PlatformSetting;
