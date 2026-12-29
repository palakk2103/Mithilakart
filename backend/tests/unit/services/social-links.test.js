const {
  DEFAULT_SOCIAL_LINKS, normalizeSocialLink, readSocialLinks, publicSocialLinks,
} = require('../../../src/constants/socialLinks');
const { AdminPlatformSettingsService } = require('../../../src/services/admin/AdminPlatformSettingsService');
const { PlatformConfigService } = require('../../../src/services/platform/PlatformConfigService');

const row = (platform, url = '', extra = {}) => ({ platform, url, enabled: true, ...extra });

describe('social links', () => {
  it.each([
    ['https://www.facebook.com/shop', 'https://www.facebook.com/shop'],
    ['https://x.com', 'https://x.com'], // kept as typed, no "/" added
    ['http://instagram.com/shop', 'http://instagram.com/shop'],
    ['  instagram.com/shop  ', 'https://instagram.com/shop'],
    ['www.youtube.com/@shop', 'https://www.youtube.com/@shop'],
    ['', ''],
    ['   ', ''],
    [null, ''],
    [undefined, ''],
  ])('normalises %p -> %p', (input, out) => {
    expect(normalizeSocialLink(input)).toBe(out);
  });

  it.each([
    'facebook', 'my page.com', 'javascript:alert(1)', 'data:text/html,x', 'ftp://files.example.com',
    'https://user@evil.example.com', 'https://', 'https://a.com/"><b>', `https://a.com/${'x'.repeat(300)}`, 12, {},
  ])('rejects %p', (input) => {
    expect(normalizeSocialLink(input)).toBeNull();
  });

  it('shows the original icons until the admin saves, and keeps addresses saved in the old shape', () => {
    expect(readSocialLinks(undefined)).toEqual(DEFAULT_SOCIAL_LINKS);
    const old = readSocialLinks({ facebook: 'https://facebook.com/new', x: '' });
    expect(old.map((e) => [e.platform, e.url])).toEqual([
      ['facebook', 'https://facebook.com/new'], ['youtube', 'https://www.youtube.com/@mithilakart'],
      ['instagram', 'https://www.instagram.com/mithilakart'], ['x', ''], ['whatsapp', ''],
    ]);
  });

  it('gives the storefront only the icons that are on and have somewhere to go, in order', () => {
    expect(publicSocialLinks([
      row('telegram', 'https://t.me/mk'), row('facebook', 'https://facebook.com/mk', { enabled: false }),
      row('x'), row('whatsapp'), row('other', 'https://sharechat.com/mk', { label: 'ShareChat' }),
    ])).toEqual([
      { platform: 'telegram', url: 'https://t.me/mk' }, { platform: 'whatsapp', url: '' },
      { platform: 'other', url: 'https://sharechat.com/mk', label: 'ShareChat' },
    ]);
    expect(publicSocialLinks([])).toEqual([]);
  });

  const makeSvc = () => {
    const saved = {};
    const svc = Object.create(AdminPlatformSettingsService.prototype);
    svc.platformSettingRepository = {
      findByKey: async () => null,
      create: async ({ key, value }) => { saved[key] = value; return { key, value }; },
      updateById: async () => ({}),
    };
    svc.platformConfigService = { invalidateCache: async () => {} };
    return { svc, saved };
  };

  it('saves a list with a new platform, full addresses and switches', async () => {
    const { svc, saved } = makeSvc();
    await svc.updateSettings({ socialLinks: [row('telegram', 't.me/mk'), row('facebook', '', { enabled: false }), row('whatsapp', 'ignored.com'), row('other', 'x.example.com', { label: ' Koo ' })] }, 'admin1');
    expect(saved.socialLinks).toEqual([
      row('telegram', 'https://t.me/mk'), row('facebook', '', { enabled: false }), row('whatsapp'), row('other', 'https://x.example.com', { label: 'Koo' }),
    ]);
  });

  it.each([
    [[row('facebook', 'not a link')], /facebook link must be a web address/],
    [[row('telegram', 'javascript:alert(1)')], /telegram link must be a web address/],
    [[row('orkut', 'https://orkut.com')], /Unknown social platform/],
    [[row('x'), row('x')], /added twice/],
    [[row('other', 'https://a.example.com', { label: ' ' })], /name of 1 to 20/],
    [Array.from({ length: 13 }, (_, i) => row('other', '', { label: 'n' + i })), /At most 12/],
    [{ facebook: 'https://facebook.com' }, /must be a list/],
  ])('refuses %p and saves nothing', async (socialLinks, message) => {
    const { svc, saved } = makeSvc();
    await expect(svc.updateSettings({ socialLinks, helpline: '1800' }, 'admin1')).rejects.toThrow(message);
    expect(saved).toEqual({});
  });

  it('is part of the public storefront config', async () => {
    const svc = Object.create(PlatformConfigService.prototype);
    svc.getConfig = async () => ({ socialLinks: [row('telegram', 'https://t.me/mk')] });
    svc.getShopStatusByTab = async () => ({});
    const config = await svc.getPublicConfig();
    expect(config.socialLinks).toEqual([{ platform: 'telegram', url: 'https://t.me/mk' }]);
  });
});
