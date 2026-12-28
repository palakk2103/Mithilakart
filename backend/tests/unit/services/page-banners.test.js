const fs = require('fs');
const path = require('path');
const { CmsService } = require('../../../src/services/cms/CmsService');
const { StorefrontService } = require('../../../src/services/cms/StorefrontService');
const { bannerSchema } = require('../../../src/validators/cms/cms.validator');
const { BANNER_PAGE_KEYS } = require('../../../src/constants/bannerPages');

const banner = { title: 'Sale', imageUrl: '/uploads/a.png', commerceFlow: 'standard', placement: 'page' };

describe('page banners (Banner Manager > Landing Pages)', () => {
  it('validator accepts a listed page and rejects an unknown one', () => {
    expect(bannerSchema.validate({ ...banner, pageKey: 'wishlist' }).error).toBeUndefined();
    expect(bannerSchema.validate({ ...banner, pageKey: 'nowhere' }).error).toBeDefined();
  });

  it('a page banner needs a page, is never tied to a category, and other placements drop the page', async () => {
    const svc = Object.create(CmsService.prototype);
    svc.categoryRepository = { findById: jest.fn() };
    await expect(svc._prepareBannerPayload({ placement: 'page' })).rejects.toThrow('Choose the page');
    const out = await svc._prepareBannerPayload({ placement: 'page', pageKey: 'wishlist', categoryId: 'a'.repeat(24) });
    expect(out).toMatchObject({ pageKey: 'wishlist', categoryId: null });
    expect((await svc._prepareBannerPayload({ placement: 'cart', pageKey: 'wishlist' })).pageKey).toBeNull();
    // An edit of name / image only leaves the banner's page alone.
    expect('pageKey' in (await svc._prepareBannerPayload({ title: 'New name' }))).toBe(false);
  });

  it('the storefront serves one page at a time and nothing for an unknown page', async () => {
    const svc = Object.create(StorefrontService.prototype);
    svc.bannerRepository = { findActive: jest.fn(async () => []) };
    await svc.getBanners('quick_shop', 'page', 'pdp');
    expect(svc.bannerRepository.findActive.mock.calls[0][0]).toEqual({ commerceFlow: 'quick_shop', categoryId: null, placement: 'page', pageKey: 'pdp' });
    expect(await svc.getBanners('quick_shop', 'page', '')).toEqual([]);
    expect(await svc.getBanners('quick_shop', 'page', { $ne: null })).toEqual([]);
    expect(svc.bannerRepository.findActive).toHaveBeenCalledTimes(1);
  });

  it('the admin and the server list the same pages', () => {
    const source = fs.readFileSync(path.join(__dirname, '../../../../frontend/src/shared/utils/bannerPages.js'), 'utf8');
    const keys = [...source.matchAll(/key: '([a-z_]+)'/g)].map((m) => m[1]);
    expect(keys.sort()).toEqual([...BANNER_PAGE_KEYS].sort());
  });
});
