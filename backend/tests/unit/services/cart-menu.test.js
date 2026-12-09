const { normalizeCartMenu, DEFAULT_CART_MENU, ICON_KEYS } = require('../../../src/constants/cartMenu');
const { AdminPlatformSettingsService } = require('../../../src/services/admin/AdminPlatformSettingsService');

const svc = Object.create(AdminPlatformSettingsService.prototype);
const ok = (cartMenu) => expect(() => svc._validateCheckoutSettings({ cartMenu })).not.toThrow();
const bad = (cartMenu) => expect(() => svc._validateCheckoutSettings({ cartMenu })).toThrow();
const flat = (m) => m.groups.flatMap((g) => g.items);

describe('cart 3-dots menu', () => {
  it('defaults reproduce the shipped menu (6 groups, 14 rows, all on)', () => {
    const m = normalizeCartMenu(null);
    expect(m.enabled).toBe(true);
    expect(m.title).toBe('Cart Options');
    expect(m.groups.map((g) => g.key)).toEqual(['personal', 'management', 'offers', 'share', 'help', 'bottom']);
    expect(flat(m)).toHaveLength(14);
    expect(flat(m).every((i) => i.enabled)).toBe(true);
    expect(m.tabs).toEqual({});
  });

  it('keeps the admin order, text, icon and switches; fills in anything missing', () => {
    const m = normalizeCartMenu({
      enabled: false,
      groups: [
        { key: 'help', title: 'NEED HELP', items: [{ key: 'policy', label: 'Policies', sub: '', icon: 'shield' }] },
        { key: 'management', items: [{ key: 'clear', enabled: false }, { key: 'merge' }] },
      ],
    });
    expect(m.enabled).toBe(false);
    expect(m.groups.map((g) => g.key).slice(0, 2)).toEqual(['help', 'management']);
    expect(m.groups.length).toBe(6);
    const help = m.groups[0];
    expect(help.title).toBe('NEED HELP');
    expect(help.items.map((i) => i.key)).toEqual(['policy', 'help']); // missing row appended
    expect(help.items[0]).toMatchObject({ label: 'Policies', sub: '', icon: 'shield', enabled: true });
    const mg = m.groups[1];
    expect(mg.items.map((i) => i.key)).toEqual(['clear', 'merge', 'save_later', 'move_all_wishlist']);
    expect(mg.items[0].enabled).toBe(false);
    expect(mg.items[0].label).toBe('Clear Cart'); // untouched text falls back to the default
  });

  it('drops unknown groups, rows and icons; strips < >; bottom has no heading', () => {
    const m = normalizeCartMenu({ title: '<b>Menu</b>', groups: [
      { key: 'nope', items: [] },
      { key: 'bottom', title: 'x', items: [{ key: 'exit_cart', icon: 'not-an-icon', label: 'Leave' }, { key: 'clear' }] },
    ] });
    expect(m.title).toBe('bMenu/b');
    expect(m.groups.find((g) => g.key === 'nope')).toBeUndefined();
    const bottom = m.groups.find((g) => g.key === 'bottom');
    expect(bottom.title).toBe('');
    expect(bottom.items.map((i) => i.key)).toEqual(['exit_cart', 'continue_shopping']);
    expect(bottom.items[0].icon).toBe('log_out');
  });

  it('a cart can have its own menu; others follow the main one', () => {
    const m = normalizeCartMenu({ tabs: { quick_shop: { enabled: false }, bogus: { enabled: false } } });
    expect(Object.keys(m.tabs)).toEqual(['quick_shop']);
    expect(m.tabs.quick_shop.enabled).toBe(false);
    expect(flat(m.tabs.quick_shop)).toHaveLength(14);
  });

  it('validator accepts the defaults and a sensible edit', () => {
    ok(DEFAULT_CART_MENU);
    ok({ enabled: false, title: 'Menu', groups: [{ key: 'help', title: 'HELP', items: [{ key: 'help', label: 'Help', sub: '', icon: ICON_KEYS[0], enabled: false }] }], tabs: { mithilak: { enabled: false } } });
  });

  it('validator refuses unknown rows, icons, tabs, long or markup text', () => {
    bad({ enabled: 'no' });
    bad({ groups: [{ key: 'x', items: [] }] });
    bad({ groups: [{ key: 'help', items: [{ key: 'clear' }] }] }); // row from another group
    bad({ groups: [{ key: 'help', items: [{ key: 'help', icon: 'rocket' }] }] });
    bad({ groups: [{ key: 'help', items: [{ key: 'help', label: '' }] }] });
    bad({ groups: [{ key: 'help', items: [{ key: 'help', label: 'x'.repeat(41) }] }] });
    bad({ groups: [{ key: 'help', items: [{ key: 'help', sub: '<script>' }] }] });
    bad({ tabs: { nope: {} } });
  });
});
