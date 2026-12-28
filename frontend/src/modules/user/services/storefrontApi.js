import customerApi from '../../../shared/api/client';

export const getHome = (commerceFlow) =>
  customerApi.get('/storefront/home', { params: commerceFlow ? { commerceFlow } : {} });

export const getFlowHome = (flow) => customerApi.get(`/storefront/${flow}/home`);

export const getBanners = (commerceFlow) =>
  customerApi.get('/storefront/banners', { params: commerceFlow ? { commerceFlow } : {} });

/** Portrait top-of-page banners of the Quick Shop ('quick_shop') / Fresh & Groceries ('fresh_grocery') home. */
export const getTabTopBanners = (commerceFlow) =>
  customerApi.get('/storefront/banners', { params: { commerceFlow, placement: 'tab_top' } });

/** Banners the admin put on one customer page (see shared/utils/bannerPages.js) for one tab. */
export const getPageBanners = (commerceFlow, page) =>
  customerApi.get('/storefront/banners', { params: { commerceFlow, placement: 'page', page } });

export const getCmsPage = (slug) => customerApi.get(`/cms/${slug}`);

export const getLegalPage = (type) => customerApi.get(`/cms/legal/${type}`);

export const getStorefrontConfig = () => customerApi.get('/storefront/config');

export const getCategoryLanding = (categoryId, tab) =>
  customerApi.get(`/storefront/category-landing/${categoryId}`, { params: tab ? { tab } : {} });

/** Every product of one landing section, for its "View All" page. */
export const getCategorySectionProducts = (categoryId, sectionId, tab) =>
  customerApi.get(`/storefront/category-landing/${categoryId}/sections/${sectionId}/products`, { params: tab ? { tab } : {} });

/** Banners for one category's listing page (Mithilak sidebar page); any category level. */
export const getCategoryListingBanners = (categoryId) =>
  customerApi.get(`/storefront/category-banners/${categoryId}`);
