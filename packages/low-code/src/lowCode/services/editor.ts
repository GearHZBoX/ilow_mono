import { omit, pick } from 'lodash-es';
import { getSiteInfo, saveSite } from '../../api/site';
import useGlobalStore from '../globalStore';
import { informSuccess, informError } from '../../utils/inform';
import { safeStringifyJSON } from '../misc';
import { useSchemaStore } from '../schema';
import { useAppStore } from '../../appStore';
import { getSerializedSchema } from '../schema/utils';

export async function syncSite(siteId, onSuccess?, onError?) {
  const {
    statusCode,
    data: siteInfo,
    statusMessage,
  } = (await getSiteInfo(siteId)) as any;
  if (statusCode === 0) {
    useGlobalStore.setState({
      site: pick(siteInfo, 'path', 'sitename', 'uid', '_id', 'versions'),
    });
    onSuccess?.(siteInfo);
  } else {
    onError?.(statusMessage);
  }
}

export function saveSiteSchema() {
  const guestMode = useAppStore.getState().guestMode;
  const { site } = useGlobalStore.getState();
  if (guestMode) {
    localStorage.setItem(
      '_tempSite',
      safeStringifyJSON({
        sitename: site.sitename,
        path: site.path,
        schema: safeStringifyJSON(getSerializedSchema()),
      }),
    );
    return Promise.resolve().then(() => ({
      statusCode: 0,
    }));
  }
  useGlobalStore.setState({ saving: true });
  const promise = saveSite(
    useGlobalStore.getState().site._id,
    safeStringifyJSON(useSchemaStore.getState().getSerializedSchema()),
  );
  promise.finally(() => useGlobalStore.setState({ saving: false }));
  return promise;
}
