const { normalizeShoppingListPdf, DEFAULT_SHOPPING_LIST_PDF, MAX_LINES } = require('../../../src/constants/shoppingListPdf');
const { AdminPlatformSettingsService } = require('../../../src/services/admin/AdminPlatformSettingsService');
const { PlatformConfigService } = require('../../../src/services/platform/PlatformConfigService');
const { DEFAULT_PLATFORM_SETTINGS } = require('../../../src/constants/platformSettings');

describe('normalizeShoppingListPdf', () => {
  it('nothing saved -> the standard PDF, spelled Mithilakart', () => {
    const d = normalizeShoppingListPdf(undefined);
    expect(d.title).toBe('Mithilakart — Shopping List');
    expect(d.disclaimer.enabled).toBe(true);
    expect(d.disclaimer.text).toMatch(/^Disclaimer:/);
    expect(Object.values(d.show).every(Boolean)).toBe(true);
    expect(JSON.stringify(d)).not.toMatch(/MithilaKart/);
    expect(d).toEqual(normalizeShoppingListPdf(DEFAULT_SHOPPING_LIST_PDF));
  });

  it('keeps custom header/footer lines and drops empty or unsafe ones', () => {
    const d = normalizeShoppingListPdf({
      headerLines: [
        { text: '100% Safe Payments', size: 'lg', bold: true, align: 'center', color: '#15803d' },
        { text: '   ' },
        { text: '<b>Hi</b>', size: 'huge', align: 'diagonal', color: 'red' },
      ],
      footerLines: [{ text: 'Helpline: 1800' }],
    });
    expect(d.headerLines).toEqual([
      { text: '100% Safe Payments', size: 'lg', bold: true, align: 'center', color: '#15803d' },
      { text: 'bHi/b', size: 'md', bold: false, align: 'left', color: '' },
    ]);
    expect(d.footerLines).toHaveLength(1);
  });

  it('an admin can switch everything off, and empty lists stay empty', () => {
    const d = normalizeShoppingListPdf({ headerLines: [], footerLines: [], disclaimer: { enabled: false, text: '' }, show: { sourceCart: false, totals: false } });
    expect(d.headerLines).toEqual([]);
    expect(d.footerLines).toEqual([]);
    expect(d.disclaimer.enabled).toBe(false);
    expect(d.show).toMatchObject({ sourceCart: false, totals: false, generatedAt: true });
  });

  it('per-cart overrides are kept only for known carts', () => {
    const d = normalizeShoppingListPdf({ tabs: { quick_shop: { footerLines: [{ text: 'Quick Shop delivers in 10 min' }] }, bogus: { footerLines: [{ text: 'x' }] } } });
    expect(Object.keys(d.tabs)).toEqual(['quick_shop']);
    expect(d.tabs.quick_shop.footerLines[0].text).toBe('Quick Shop delivers in 10 min');
    expect(d.tabs.quick_shop.headerLines).toBeUndefined();
  });
});

describe('shoppingListPdf validation', () => {
  const svc = new AdminPlatformSettingsService({}, {}, null);
  const ok = (shoppingListPdf) => expect(() => svc._validateCheckoutSettings({ shoppingListPdf })).not.toThrow();
  const bad = (shoppingListPdf) => expect(() => svc._validateCheckoutSettings({ shoppingListPdf })).toThrow();

  it('accepts a full valid config', () => {
    ok(DEFAULT_SHOPPING_LIST_PDF);
    ok({ title: 'Mithilakart', headerLines: [{ text: 'Hello', size: 'sm', align: 'right', bold: true, color: '#fff' }], show: { totals: false }, tabs: { mithilak: { disclaimer: { enabled: true, text: 'x' } } } });
  });

  it('rejects invalid input', () => {
    bad(null);
    bad([]);
    bad({ title: 5 });
    bad({ title: '<script>' });
    bad({ headerLines: 'nope' });
    bad({ headerLines: Array.from({ length: MAX_LINES + 1 }, () => ({ text: 'a' })) });
    bad({ headerLines: [{ text: 'a'.repeat(201) }] });
    bad({ headerLines: [{ text: 'a', size: 'xl' }] });
    bad({ footerLines: [{ text: 'a', align: 'top' }] });
    bad({ footerLines: [{ text: 'a', color: 'url(x)' }] });
    bad({ disclaimer: { enabled: 'yes', text: 'x' } });
    bad({ show: { bogus: true } });
    bad({ show: { totals: 'no' } });
    bad({ tabs: { nope: {} } });
    bad({ tabs: { quick_shop: { footerLines: [{ text: 5 }] } } });
  });
});

describe('public config', () => {
  it('always returns complete settings', async () => {
    const svc = new PlatformConfigService({});
    svc.getConfig = async () => ({ ...DEFAULT_PLATFORM_SETTINGS, shoppingListPdf: { title: 'Mithilakart List' } });
    const cfg = await svc.getPublicConfig();
    expect(cfg.shoppingListPdf.title).toBe('Mithilakart List');
    expect(cfg.shoppingListPdf.disclaimer.enabled).toBe(true);
  });
});
