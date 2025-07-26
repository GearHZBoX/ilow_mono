import base from './base';

export const listSites = (keyword = '') => {
  return base.get('listSites', { params: { keyword } });
};

export const createSite = ({ sitename, path, schema }) => {
  return base.post('createSite', { sitename, path, schema });
};

export const saveSite = (siteId: string, schema: string) => {
  return base.post('saveSite', { siteId, schema });
};

export const updateSite = (siteId: string, site: any) => {
  return base.post('updateSite', { siteId, site });
};

export const getSiteInfo = (siteId: string) => {
  return base.get('siteInfo', { params: { siteId } });
};

export const publishSite = (siteId: string, { version, title, schema }) => {
  return base.post('publishSite', { siteId, version, title, schema });
};

export const getPublishedSite = (sitePath: string) => {
  return base.get('publishedSite', { params: { sitePath } });
};

export const delSite = (siteId: string) => {
  return base.post('delSite', { siteId });
};
