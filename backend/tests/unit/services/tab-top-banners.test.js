const { CmsService } = require('../../../src/services/cms/CmsService');
const { StorefrontService } = require('../../../src/services/cms/StorefrontService');
const { bannerSchema } = require('../../../src/validators/cms/cms.validator');

describe('tab_top banners (Quick Shop / Fresh & Groceries top slider)', () => {
  it('validator accepts the tab_top placement', () => {
    const { error } = bannerSchema.validate({ title: 'Sale', imageUrl: '/uploads/a.png', commerceFlow: 'quick_shop', placement: 'tab_top' });
    expect(error).toBeUndefined();
  });

  it('a tab_top banner is never tied to a category', async () => {
    const svc = Object.create(CmsService.prototype);
    svc.categoryRepository = { findById: jest.fn() };
    const out = await svc._prepareBannerPayload({ placement: 'tab_top', categoryId: 'a'.repeat(24) });
    expect(out.categoryId).toBeNull();
    expect(svc.categoryRepository.findById).not.toHaveBeenCalled();
  });

  it('the storefront serves tab_top banners only on request and keeps them out of the normal home banners', async () => {
    const svc = Object.create(StorefrontService.prototype);
    svc.bannerRepository = { findActive: jest.fn(async () => []) };
    await svc.getBanners('quick_shop', 'tab_top');
    expect(svc.bannerRepository.findActive.mock.calls[0][0]).toMatchObject({ commerceFlow: 'quick_shop', categoryId: null, placement: 'tab_top' });
    await svc.getBanners('quick_shop', 'home');
    expect(svc.bannerRepository.findActive.mock.calls[1][0].placement).toEqual({ $nin: ['cart', 'tab_top', 'page'] });
    await svc.getBanners('quick_shop', 'cart');
    expect(svc.bannerRepository.findActive.mock.calls[2][0].placement).toBe('cart');
  });
});
