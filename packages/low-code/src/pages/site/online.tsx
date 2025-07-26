import { useEffect } from 'react';
import { useParams } from 'react-router';
import { getPublishedSite } from '../../api/site';
import { informError } from '../../utils/inform';
import { initialSchema } from '../../lowCode/schema/utils';
import { safeParseJSON } from '../../lowCode/misc';
import Canvas from '../../lowCode/canvas';
import React from 'react';
import useGlobalStore from '../../lowCode/globalStore';

useGlobalStore.setState({ mode: 'publish' });

const Online = () => {
  const { sitePath } = useParams();

  useEffect(() => {
    if (!sitePath) {
      return;
    }
    getPublishedSite(sitePath).then((res: any) => {
      if (res.statusCode !== 0) {
        informError(res.statusMessage);
        return;
      }
      const { schema } = res.data;
      initialSchema(safeParseJSON(schema));
    });
  }, [sitePath]);

  return <Canvas />;
};

export default Online;
