const { normalizeHeadingMedia } = require('../../../src/constants/headingMedia');
const { headingMediaSchema, landingConfigSchema, landingSectionSchema, sectionUpdateSchema } = require('../../../src/validators/cms/cms.validator');
const CategoryLandingConfig = require('../../../src/models/CategoryLandingConfig');
const CategoryLandingSection = require('../../../src/models/CategoryLandingSection');
const CustomPackage = require('../../../src/models/CustomPackage');
const HomeSection = require('../../../src/models/HomeSection');
const { PackageService } = require('../../../src/services/catalog/PackageService');
const { CategoryLandingService } = require('../../../src/services/cms/CategoryLandingService');
const { CmsService } = require('../../../src/services/cms/CmsService');
const { StorefrontService } = require('../../../src/services/cms/StorefrontService');

const CAT = '64b000000000000000000001';
const SEC = '64b0000000000000000000a1';

describe('heading media normalization', () => {
  it('supports emoji, allowlisted icon, image URL, left/right position, and explicit none', () => {
    expect(normalizeHeadingMedia(null)).toBeNull();
    expect(normalizeHeadingMedia(undefined)).toBeNull();
    expect(normalizeHeadingMedia({ type: 'none' })).toEqual({
      type: 'none', emoji: '', iconKey: null, imageUrl: '', position: 'left',
    });
    expect(normalizeHeadingMedia({ type: 'emoji', emoji: '🛍️', position: 'right' })).toEqual({
      type: 'emoji', emoji: '🛍️', iconKey: null, imageUrl: '', position: 'right',
    });
    expect(normalizeHeadingMedia({ type: 'icon', iconKey: 'sparkles', position: 'left' })).toEqual({
      type: 'icon', emoji: '', iconKey: 'sparkles', imageUrl: '', position: 'left',
    });
    expect(normalizeHeadingMedia({ type: 'image', imageUrl: '/uploads/icon.png', position: 'right' })).toEqual({
      type: 'image', emoji: '', iconKey: null, imageUrl: '/uploads/icon.png', position: 'right',
    });
  });

  it('rejects unknown icon keys and unsafe URLs', () => {
    expect(normalizeHeadingMedia({ type: 'icon', iconKey: 'not-allowed-icon' })).toBeNull();
    expect(normalizeHeadingMedia({ type: 'image', imageUrl: 'javascript:alert(1)' })).toBeNull();
    expect(normalizeHeadingMedia({ type: 'image', imageUrl: '//evil.example/icon.png' })).toBeNull();
    expect(normalizeHeadingMedia({ type: 'emoji', emoji: '   ' })).toBeNull();
  });
});

describe('heading media Joi validation', () => {
  it('accepts null and valid emoji/icon/image payloads', () => {
    expect(headingMediaSchema.validate(null).error).toBeUndefined();
    expect(headingMediaSchema.validate({ type: 'emoji', emoji: '✨', position: 'right' }).error).toBeUndefined();
    expect(headingMediaSchema.validate({ type: 'icon', iconKey: 'fire', position: 'left' }).error).toBeUndefined();
    expect(headingMediaSchema.validate({ type: 'image', imageUrl: 'https://cdn.example.com/a.png', position: 'right' }).error).toBeUndefined();
    expect(landingConfigSchema.validate({ subcategoriesTitle: 'Shop by Category', subcategoriesTitleMedia: { type: 'image', imageUrl: '/x.png', position: 'left' } }).error).toBeUndefined();
    expect(landingSectionSchema.validate({ title: 'Trending', titleMedia: { type: 'icon', iconKey: 'trend' }, subtitle: 'Fresh', subtitleMedia: { type: 'emoji', emoji: '🔥', position: 'right' } }).error).toBeUndefined();
    expect(sectionUpdateSchema.validate({ title: 'Top Deals', titleMedia: { type: 'none' } }).error).toBeUndefined();
  });

  it('rejects invalid icon keys, positions, and protocol-relative URLs', () => {
    expect(headingMediaSchema.validate({ type: 'icon', iconKey: 'badKey' }).error).toBeDefined();
    expect(headingMediaSchema.validate({ type: 'emoji', emoji: '🔥', position: 'center' }).error).toBeDefined();
    expect(headingMediaSchema.validate({ type: 'image', imageUrl: '//evil.com/a.png' }).error).toBeDefined();
  });
});

describe('heading media Mongoose models', () => {
  it('validates heading media subdocuments on all 4 editable heading models', () => {
    const cfg = new CategoryLandingConfig({
      categoryId: CAT,
      subcategoriesTitle: 'Shop by Category',
      subcategoriesTitleMedia: { type: 'image', imageUrl: '/cat-icon.png', position: 'right' },
    });
    expect(cfg.validateSync()).toBeUndefined();

    const sec = new CategoryLandingSection({
      categoryId: CAT,
      title: 'Featured',
      titleMedia: { type: 'emoji', emoji: '✨', position: 'left' },
      subtitle: 'Top picks',
      subtitleMedia: { type: 'icon', iconKey: 'star', position: 'right' },
    });
    expect(sec.validateSync()).toBeUndefined();

    const pkg = new CustomPackage({
      name: 'Dwiragman Set',
      slug: 'dwiragman-set',
      productId: 'b'.repeat(24),
      fullPrice: 3000,
      items: [{ name: 'Item 1' }],
      sectionTitle: 'Customisable Packages',
      sectionTitleMedia: { type: 'image', imageUrl: '/pkg.png', position: 'left' },
    });
    expect(pkg.validateSync()).toBeUndefined();

    const hs = new HomeSection({
      sectionKey: 'trending-this-week',
      title: 'Trending Now',
      titleMedia: { type: 'icon', iconKey: 'fire', position: 'right' },
    });
    expect(hs.validateSync()).toBeUndefined();
  });
});

describe('heading media services', () => {
  it('PackageService serializes and cleans sectionTitleMedia', () => {
    const svc = new PackageService({ platformConfigService: { getConfig: async () => ({}) } });
    const base = { _id: 'a'.repeat(24), slug: 's', name: 'Set', productId: 'b'.repeat(24), fullPrice: 2000, items: [] };
    expect(svc._serializePublic(base, 800).sectionTitleMedia).toBeNull();
    expect(
      svc._serializePublic({ ...base, sectionTitleMedia: { type: 'emoji', emoji: '🎁', position: 'right' } }, 800).sectionTitleMedia
    ).toEqual({ type: 'emoji', emoji: '🎁', iconKey: null, imageUrl: '', position: 'right' });
    expect(svc._clean({ sectionTitleMedia: { type: 'icon', iconKey: 'crown', position: 'right' } }).sectionTitleMedia).toEqual({
      type: 'icon', emoji: '', iconKey: 'crown', imageUrl: '', position: 'right',
    });
    expect(svc._clean({ sectionTitleMedia: { type: 'image', imageUrl: 'javascript:bad' } }).sectionTitleMedia).toBeNull();
  });

  it('CategoryLandingService persists and returns heading media on subcategories and sections', async () => {
    const savedConfig = {
      enabled: true,
      blockOrder: [],
      subcategoriesTitle: 'Shop by Category',
      subcategoriesTitleMedia: { type: 'image', imageUrl: '/shop.png', position: 'left' },
    };
    const savedSection = {
      _id: SEC,
      title: 'Hot Picks',
      titleMedia: { type: 'emoji', emoji: '🔥', position: 'right' },
      subtitle: 'Limited stock',
      subtitleMedia: { type: 'icon', iconKey: 'bell', position: 'left' },
      sectionType: 'best_sellers',
      productLimit: 4,
    };
    const configRepository = {
      findByCategory: jest.fn().mockResolvedValue(savedConfig),
      upsertByCategory: jest.fn(async (id, d) => ({ categoryId: id, ...d })),
    };
    const service = new CategoryLandingService({
      bannerRepository: { findActive: jest.fn().mockResolvedValue([]), find: jest.fn().mockResolvedValue([]) },
      sectionRepository: {
        findForCategory: jest.fn().mockResolvedValue([savedSection]),
        count: jest.fn().mockResolvedValue(0),
        create: jest.fn(async (d) => ({ _id: SEC, ...d })),
        findById: jest.fn().mockResolvedValue({ _id: SEC, categoryId: CAT, deletedAt: null }),
        updateById: jest.fn(async (id, d) => ({ _id: id, ...d })),
        softDelete: jest.fn(),
      },
      configRepository,
      categoryRepository: {
        findById: jest.fn().mockResolvedValue({ _id: CAT, parentIds: [], parentId: null, deletedAt: null }),
        findSubtreeIds: jest.fn().mockResolvedValue([CAT]),
      },
      categoryService: {
        listPublicTree: jest.fn().mockResolvedValue([
          { id: CAT, name: 'Vivah', children: [{ id: 'sub1', name: 'Haldi', children: [] }] },
        ]),
      },
      productRepository: { findAdmin: jest.fn().mockResolvedValue([]) },
      marketplaceListingService: { listPublicForTab: jest.fn().mockResolvedValue({ items: [{ productId: 'p1' }] }) },
      cacheService: { get: jest.fn().mockResolvedValue(null), set: jest.fn().mockResolvedValue(), delByPattern: jest.fn().mockResolvedValue() },
    });

    const pub = await service.getPublicLanding(CAT, 'en', 'mithilak');
    expect(pub.blocks[0].titleMedia).toEqual({ type: 'image', emoji: '', iconKey: null, imageUrl: '/shop.png', position: 'left' });
    expect(pub.blocks[1].titleMedia).toEqual({ type: 'emoji', emoji: '🔥', iconKey: null, imageUrl: '', position: 'right' });
    expect(pub.blocks[1].subtitleMedia).toEqual({ type: 'icon', emoji: '', iconKey: 'bell', imageUrl: '', position: 'left' });

    const admin = await service.getAdminLanding(CAT);
    expect(admin.subcategoriesTitleMedia).toEqual({ type: 'image', emoji: '', iconKey: null, imageUrl: '/shop.png', position: 'left' });

    await service.updateConfig(CAT, { subcategoriesTitle: 'Shop', subcategoriesTitleMedia: { type: 'emoji', emoji: '🛍️', position: 'right' } });
    expect(configRepository.upsertByCategory).toHaveBeenCalledWith(CAT, {
      subcategoriesTitle: 'Shop',
      subcategoriesTitleMedia: { type: 'emoji', emoji: '🛍️', iconKey: null, imageUrl: '', position: 'right' },
    });
  });

  it('CmsService and StorefrontService normalize and expose HomeSection titleMedia', async () => {
    const homeSectionRepository = {
      findByKey: jest.fn().mockResolvedValue(null),
      create: jest.fn(async (d) => ({ _id: 'h1', ...d })),
      updateById: jest.fn(async (id, d) => ({ _id: id, ...d })),
      findByFlow: jest.fn().mockResolvedValue([
        {
          sectionKey: 'trending-this-week',
          title: 'Trending Now',
          titleMedia: { type: 'image', imageUrl: '/trend.png', position: 'right' },
          viewAllLink: '',
          sortOrder: 0,
          productIds: [],
        },
      ]),
    };
    const cacheService = {
      get: jest.fn().mockResolvedValue(null),
      set: jest.fn().mockResolvedValue(),
      delByPattern: jest.fn().mockResolvedValue(),
    };
    const cms = new CmsService({ homeSectionRepository, cacheService });
    const created = await cms.updateSection('trending-this-week', 'mithilak', {
      title: 'Trending Now',
      titleMedia: { type: 'image', imageUrl: '/trend.png', position: 'right' },
    });
    expect(created.titleMedia).toEqual({ type: 'image', emoji: '', iconKey: null, imageUrl: '/trend.png', position: 'right' });

    const sf = new StorefrontService({
      bannerRepository: { findActive: jest.fn().mockResolvedValue([]) },
      categoryChipRepository: { findActive: jest.fn().mockResolvedValue([]) },
      homeSectionRepository,
      productRepository: { findPublic: jest.fn().mockResolvedValue([]) },
      categoryService: { listPublicTree: jest.fn().mockResolvedValue([]) },
      cacheService,
    });
    const home = await sf.getHome('mithilak', 'en');
    expect(home.sections[0].titleMedia).toEqual({ type: 'image', emoji: '', iconKey: null, imageUrl: '/trend.png', position: 'right' });
  });
});

