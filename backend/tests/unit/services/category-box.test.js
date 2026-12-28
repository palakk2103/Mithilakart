const { normalizeCategoryBox, DEFAULT_CATEGORY_BOX } = require('../../../src/constants/categoryBox');
const { AdminPlatformSettingsService } = require('../../../src/services/admin/AdminPlatformSettingsService');

const validate = (value) => () => AdminPlatformSettingsService.prototype._validateCategoryBox.call({}, value);

describe('category box design setting', () => {
  it('gives every section the default look when nothing is saved', () => {
    expect(normalizeCategoryBox(undefined)).toEqual(DEFAULT_CATEGORY_BOX);
    expect(Object.keys(DEFAULT_CATEGORY_BOX)).toEqual(['mithilakart', 'mithilak', 'quickshop', 'freshgrocery']);
    expect(DEFAULT_CATEGORY_BOX.mithilak).toEqual({ enabled: true, bgColor: '', radius: 20, padding: 12, margin: 0, layout: '', childLayout: '' });
  });

  it('keeps each section separate', () => {
    const out = normalizeCategoryBox({ quickshop: { enabled: false, bgColor: '#FFF8EE', radius: 8, padding: 20, margin: 6, layout: 'scroll', childLayout: 'grid' } });
    expect(out.quickshop).toEqual({ enabled: false, bgColor: '#FFF8EE', radius: 8, padding: 20, margin: 6, layout: 'scroll', childLayout: 'grid' });
    expect(out.freshgrocery).toEqual(DEFAULT_CATEGORY_BOX.freshgrocery);
  });

  it('never passes an unsafe stored value to customers', () => {
    const out = normalizeCategoryBox({ mithilak: { bgColor: 'url(javascript:1)', radius: 900, padding: -4, margin: 'big', layout: 'carousel', childLayout: 'carousel' } });
    expect(out.mithilak).toEqual({ enabled: true, bgColor: '', radius: 32, padding: 0, margin: 0, layout: '', childLayout: '' });
  });

  it('accepts a valid save and rejects a bad one', () => {
    expect(validate(DEFAULT_CATEGORY_BOX)).not.toThrow();
    expect(validate({ toys: {} })).toThrow(/unknown section/);
    expect(validate({ mithilak: { bgColor: 'red' } })).toThrow(/colour/);
    expect(validate({ mithilak: { radius: 100 } })).toThrow(/between 0 and 32/);
    expect(validate({ mithilak: { shadow: 1 } })).toThrow(/unknown field/);
    expect(validate({ mithilak: { layout: 'grid' } })).not.toThrow();
    expect(validate({ mithilak: { layout: 'carousel' } })).toThrow(/layout/);
    expect(validate({ mithilakart: { childLayout: 'grid' } })).not.toThrow();
    expect(validate({ mithilakart: { childLayout: 'carousel' } })).toThrow(/childLayout/);
  });
});

describe('category box: one main category shown differently', () => {
  const fashion = 'aaaaaaaaaaaaaaaaaaaaaaaa';
  const beauty = 'bbbbbbbbbbbbbbbbbbbbbbbb';

  it('keeps each category\'s own choice, per section', () => {
    const out = normalizeCategoryBox({ mithilakart: { layout: 'grid', categories: { [fashion]: { layout: 'scroll', childLayout: 'grid' }, [beauty]: { childLayout: 'scroll' } } } });
    expect(out.mithilakart.categories).toEqual({ [fashion]: { layout: 'scroll', childLayout: 'grid' }, [beauty]: { childLayout: 'scroll' } });
    expect(out.mithilak).toEqual(DEFAULT_CATEGORY_BOX.mithilak);
  });

  it('drops empty, unsafe and unknown overrides', () => {
    const out = normalizeCategoryBox({ mithilak: { categories: { [fashion]: { layout: '', childLayout: 'carousel' }, 'not-an-id': { layout: 'grid' }, [beauty]: { layout: 'grid', colour: 'red' } } } });
    expect(out.mithilak.categories).toEqual({ [beauty]: { layout: 'grid' } });
  });

  it('accepts a valid save and rejects a bad one', () => {
    expect(validate({ quickshop: { categories: { [fashion]: { layout: 'scroll' } } } })).not.toThrow();
    expect(validate({ quickshop: { categories: {} } })).not.toThrow();
    expect(validate({ quickshop: { categories: [] } })).toThrow(/must be an object/);
    expect(validate({ quickshop: { categories: { abc: { layout: 'grid' } } } })).toThrow(/not a category id/);
    expect(validate({ quickshop: { categories: { [fashion]: { layout: 'carousel' } } } })).toThrow(/layout/);
    expect(validate({ quickshop: { categories: { [fashion]: { radius: 4 } } } })).toThrow(/unknown field/);
  });
});

const { PlatformConfigService } = require('../../../src/services/platform/PlatformConfigService');

describe('category box: admin save reaches the storefront config', () => {
  it('stores the setting and serves it publicly, one section at a time', async () => {
    const rows = [];
    const platformSettingRepository = {
      find: async () => rows,
      findByKey: async (key) => rows.find((r) => r.key === key) || null,
      create: async (doc) => { const row = { _id: String(rows.length + 1), ...doc }; rows.push(row); return row; },
      updateById: async (id, patch) => Object.assign(rows.find((r) => r._id === id), patch),
    };
    const cache = new Map();
    const platformConfigService = new PlatformConfigService({
      platformSettingRepository,
      deliveryChargeRuleRepository: { findActive: async () => [] },
      cacheService: { get: async (k) => cache.get(k), set: async (k, v) => cache.set(k, v), del: async (k) => cache.delete(k) },
    });
    const admin = new AdminPlatformSettingsService({ platformSettingRepository, commissionRuleRepository: {}, platformConfigService });

    expect((await platformConfigService.getPublicConfig()).categoryBox).toEqual(DEFAULT_CATEGORY_BOX);

    const fresh = { enabled: true, bgColor: '#FFF1C2', radius: 8, padding: 20, margin: 4, layout: 'grid', childLayout: 'scroll' };
    await admin.updateSettings({ categoryBox: { ...DEFAULT_CATEGORY_BOX, freshgrocery: fresh } }, 'admin1');
    const first = (await platformConfigService.getPublicConfig()).categoryBox;
    expect(first.freshgrocery).toEqual(fresh);
    expect(first.quickshop).toEqual(DEFAULT_CATEGORY_BOX.quickshop);

    // A second save updates the same row and the cached answer is dropped.
    await admin.updateSettings({ categoryBox: { ...DEFAULT_CATEGORY_BOX, freshgrocery: { ...fresh, enabled: false } } }, 'admin1');
    expect((await platformConfigService.getPublicConfig()).categoryBox.freshgrocery.enabled).toBe(false);
    expect(rows.filter((r) => r.key === 'categoryBox')).toHaveLength(1);
  });
});
