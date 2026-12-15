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
      { type: 'text', text: '100% Safe Payments', size: 'lg', bold: true, align: 'center', color: '#15803d' },
      { type: 'text', text: 'bHi/b', size: 'md', bold: false, align: 'left', color: '' },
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

describe('image lines (logo / banner)', () => {
  it('keeps an uploaded image with its size and alignment, defaulting to a centred banner', () => {
    const d = normalizeShoppingListPdf({
      headerLines: [
        { type: 'image', url: '/uploads/cms/banner.png', size: 'lg', align: 'left' },
        { type: 'image', url: 'https://cdn.example.com/logo.jpg' },
        { type: 'image', url: '/uploads/cms/x.png', size: 'huge', align: 'diagonal' },
      ],
      footerLines: [{ type: 'image', url: '/uploads/cms/footer.webp', size: 'sm', align: 'right' }, { text: 'Thanks' }],
    });
    expect(d.headerLines).toEqual([
      { type: 'image', url: '/uploads/cms/banner.png', size: 'lg', align: 'left' },
      { type: 'image', url: 'https://cdn.example.com/logo.jpg', size: 'banner', align: 'center' },
      { type: 'image', url: '/uploads/cms/x.png', size: 'banner', align: 'center' },
    ]);
    expect(d.footerLines.map((l) => l.type)).toEqual(['image', 'text']);
  });

  it('drops images with a missing or unsafe address', () => {
    const d = normalizeShoppingListPdf({
      headerLines: [
        { type: 'image', url: '' },
        { type: 'image', url: 'javascript:alert(1)' },
        { type: 'image', url: 'data:image/png;base64,AAAA' },
        { type: 'image', url: '/uploads/a b.png' },
        { type: 'image', url: '/other/path.png' },
        { type: 'image' },
      ],
    });
    expect(d.headerLines).toEqual([]);
  });

  it('is validated for the admin save', () => {
    const svc = new AdminPlatformSettingsService({}, {}, null);
    const run = (headerLines) => () => svc._validateCheckoutSettings({ shoppingListPdf: { headerLines } });
    expect(run([{ type: 'image', url: '/uploads/cms/a.png', size: 'banner', align: 'center' }])).not.toThrow();
    expect(run([{ type: 'image', url: 'https://x.com/a.png' }])).not.toThrow();
    expect(run([{ type: 'image', url: 'javascript:alert(1)' }])).toThrow();
    expect(run([{ type: 'image', url: '' }])).toThrow();
    expect(run([{ type: 'image', url: '/uploads/a.png', size: 'giant' }])).toThrow();
    expect(run([{ type: 'video', text: 'x' }])).toThrow();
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

describe('full-width header / footer banners', () => {
  const svc = new AdminPlatformSettingsService({}, {}, null);
  const ok = (shoppingListPdf) => expect(() => svc._validateCheckoutSettings({ shoppingListPdf })).not.toThrow();
  const bad = (shoppingListPdf) => expect(() => svc._validateCheckoutSettings({ shoppingListPdf })).toThrow();

  it('the standard PDF has no banners', () => {
    const d = normalizeShoppingListPdf(undefined);
    expect(d.headerBanner).toBeNull();
    expect(d.footerBanner).toBeNull();
  });

  it('keeps a saved top and bottom banner (one picture each), drops unsafe ones', () => {
    const d = normalizeShoppingListPdf({ headerBanner: { url: '/uploads/cms/top.png' }, footerBanner: { url: 'https://cdn.example.com/bottom.jpg' } });
    expect(d.headerBanner).toEqual({ url: '/uploads/cms/top.png' });
    expect(d.footerBanner).toEqual({ url: 'https://cdn.example.com/bottom.jpg' });
    const e = normalizeShoppingListPdf({ headerBanner: { url: 'javascript:alert(1)' }, footerBanner: { url: '' } });
    expect(e.headerBanner).toBeNull();
    expect(e.footerBanner).toBeNull();
    expect(normalizeShoppingListPdf({ headerBanner: null }).headerBanner).toBeNull();
  });

  it('an old full-width image line becomes the banner (first of the header, last of the footer) without re-saving', () => {
    const d = normalizeShoppingListPdf({
      headerLines: [{ type: 'image', url: '/uploads/cms/old-top.png', size: 'banner', align: 'center' }, { text: 'Hello' }],
      footerLines: [{ text: 'Thanks' }, { type: 'image', url: '/uploads/cms/old-bottom.png', size: 'banner', align: 'left' }],
    });
    expect(d.headerBanner).toEqual({ url: '/uploads/cms/old-top.png' });
    expect(d.headerLines.map((l) => l.text)).toEqual(['Hello']);
    expect(d.footerBanner).toEqual({ url: '/uploads/cms/old-bottom.png' });
    expect(d.footerLines.map((l) => l.text)).toEqual(['Thanks']);
  });

  it('old small logos stay as lines, and a saved banner choice is never overridden by the old image lines', () => {
    const logo = normalizeShoppingListPdf({ headerLines: [{ type: 'image', url: '/uploads/cms/logo.png', size: 'sm', align: 'left' }] });
    expect(logo.headerBanner).toBeNull();
    expect(logo.headerLines).toHaveLength(1);
    const chosen = normalizeShoppingListPdf({ headerBanner: null, headerLines: [{ type: 'image', url: '/uploads/cms/x.png', size: 'banner' }] });
    expect(chosen.headerBanner).toBeNull();
    expect(chosen.headerLines).toHaveLength(1);
  });

  it('every cart can have its own title, banners, lines, disclaimer and switches', () => {
    const d = normalizeShoppingListPdf({
      tabs: {
        quick_shop: {
          title: 'Quick Shop — Shopping List',
          headerBanner: { url: '/uploads/cms/q-top.png' },
          footerBanner: null,
          show: { totals: false, bogus: true },
          footerLines: [{ text: '10 minute delivery' }],
        },
        mithilak: { headerLines: [{ type: 'image', url: '/uploads/cms/m.png', size: 'banner' }] },
      },
    });
    expect(d.tabs.quick_shop).toMatchObject({ title: 'Quick Shop — Shopping List', headerBanner: { url: '/uploads/cms/q-top.png' }, footerBanner: null, show: { totals: false } });
    expect(d.tabs.quick_shop.show.bogus).toBeUndefined();
    expect(d.tabs.quick_shop.footerLines).toHaveLength(1);
    // legacy per-cart header image also upgrades inside the cart's own layer
    expect(d.tabs.mithilak.headerBanner).toEqual({ url: '/uploads/cms/m.png' });
    expect(d.tabs.mithilak.headerLines).toEqual([]);
    // a cart that overrides nothing stays out
    expect(d.tabs.mithilakart).toBeUndefined();
  });

  it('is validated for the admin save', () => {
    ok({ headerBanner: { url: '/uploads/cms/a.png' }, footerBanner: null });
    ok({ tabs: { quick_shop: { title: 'Quick', headerBanner: { url: 'https://x.com/a.png' }, footerBanner: null, show: { totals: false } } } });
    bad({ headerBanner: 'a.png' });
    bad({ headerBanner: { url: 'javascript:alert(1)' } });
    bad({ footerBanner: { url: '' } });
    bad({ headerBanner: [] });
    bad({ tabs: { quick_shop: { headerBanner: { url: 'ftp://x/a.png' } } } });
    bad({ tabs: { quick_shop: { title: '<b>' } } });
    bad({ tabs: { quick_shop: { show: { bogus: true } } } });
    bad({ tabs: { quick_shop: { show: { totals: 'no' } } } });
  });
});
