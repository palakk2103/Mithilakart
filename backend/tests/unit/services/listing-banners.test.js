const { CmsService } = require('../../../src/services/cms/CmsService');
const { StorefrontService } = require('../../../src/services/cms/StorefrontService');
const { bannerSchema } = require('../../../src/validators/cms/cms.validator');

const MAIN = 'a'.repeat(24);
const SUB = 'b'.repeat(24);
const categories = {
  [MAIN]: { _id: MAIN, parentIds: [], deletedAt: null },
  [SUB]: { _id: SUB, parentIds: [MAIN], deletedAt: null },
};

const makeCms = () => {
  const svc = Object.create(CmsService.prototype);
  svc.categoryRepository = { findById: jest.fn(async (id) => categories[id] || null) };
  svc.bannerRepository = { find: jest.fn(async () => []) };
  return svc;
};

describe('listing page banners', () => {
  it('validator accepts the listing placement', () => {
    const { error } = bannerSchema.validate({ title: 'Dwirangman', imageUrl: '/uploads/a.png', categoryId: SUB, placement: 'listing' });
    expect(error).toBeUndefined();
  });

  it('a sub-category banner is allowed only for the listing placement', async () => {
    const svc = makeCms();
    await expect(svc._prepareBannerPayload({ categoryId: SUB, placement: 'listing' })).resolves.toMatchObject({ categoryId: SUB });
    await expect(svc._prepareBannerPayload({ categoryId: SUB })).rejects.toThrow(/main categories/);
    await expect(svc._prepareBannerPayload({ categoryId: SUB, placement: 'home' })).rejects.toThrow(/main categories/);
  });

  it('main categories keep working and a listing banner needs a category', async () => {
    const svc = makeCms();
    await expect(svc._prepareBannerPayload({ categoryId: MAIN })).resolves.toMatchObject({ categoryId: MAIN });
    await expect(svc._prepareBannerPayload({ categoryId: '', placement: 'listing' })).rejects.toThrow(/needs a category/);
  });

  it('unknown categories are still rejected', async () => {
    const svc = makeCms();
    await expect(svc._prepareBannerPayload({ categoryId: 'c'.repeat(24), placement: 'listing' })).rejects.toThrow(/does not exist/);
  });

  it('admin list can be limited to listing banners', async () => {
    const svc = makeCms();
    await svc.listBanners(SUB, 'listing');
    expect(svc.bannerRepository.find).toHaveBeenCalledWith({ deletedAt: null, categoryId: SUB, placement: 'listing' }, expect.anything());
    await svc.listBanners(SUB);
    expect(svc.bannerRepository.find).toHaveBeenLastCalledWith({ deletedAt: null, categoryId: SUB }, expect.anything());
  });

  it('public endpoint returns only active listing banners, in order, with a lean shape', async () => {
    const svc = Object.create(StorefrontService.prototype);
    svc.bannerRepository = { findActive: jest.fn(async () => [
      { _id: 'x1', title: 'One', imageUrl: '/u/1.png', mobileImageUrl: null, linkUrl: null, isActive: true, secret: 'no' },
    ]) };
    const out = await svc.getCategoryListingBanners(SUB);
    expect(svc.bannerRepository.findActive).toHaveBeenCalledWith({ categoryId: SUB, placement: 'listing' }, { sort: { sortOrder: 1 } });
    expect(out).toEqual([{ id: 'x1', title: 'One', imageUrl: '/u/1.png', mobileImageUrl: null, aspectRatio: null, linkUrl: null }]);
  });
});

describe('banner aspect ratio', () => {
  it('validator accepts the offered shapes, null and empty, and rejects others', () => {
    const base = { title: 'Ratio test', imageUrl: '/uploads/a.png' };
    ['3:4', '16:9', '4:3', '1:1', '2:1', '4:1'].forEach((r) => expect(bannerSchema.validate({ ...base, aspectRatio: r }).error).toBeUndefined());
    expect(bannerSchema.validate({ ...base, aspectRatio: null }).error).toBeUndefined();
    expect(bannerSchema.validate({ ...base, aspectRatio: '' }).error).toBeUndefined();
    expect(bannerSchema.validate({ ...base, aspectRatio: '7:5' }).error).toBeDefined();
  });

  it('an empty ratio is stored as null (section default)', async () => {
    const svc = makeCms();
    await expect(svc._prepareBannerPayload({ aspectRatio: '' })).resolves.toMatchObject({ aspectRatio: null });
    await expect(svc._prepareBannerPayload({ aspectRatio: '16:9' })).resolves.toMatchObject({ aspectRatio: '16:9' });
  });

  it('storefront banner payloads carry the ratio', async () => {
    const svc = Object.create(StorefrontService.prototype);
    svc.bannerRepository = { findActive: jest.fn(async () => [{ _id: 'x1', title: 'One', imageUrl: '/u/1.png', aspectRatio: '3:4', commerceFlow: 'mithilak', sortOrder: 0 }]) };
    const home = await svc.getBanners('mithilak', 'home');
    expect(home[0].aspectRatio).toBe('3:4');
    const listing = await svc.getCategoryListingBanners(SUB);
    expect(listing[0].aspectRatio).toBe('3:4');
  });
});
