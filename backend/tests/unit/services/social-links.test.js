const { DEFAULT_SOCIAL_LINKS, normalizeSocialLink, normalizeSocialLinks } = require('../../../src/constants/socialLinks');
const { AdminPlatformSettingsService } = require('../../../src/services/admin/AdminPlatformSettingsService');
const { PlatformConfigService } = require('../../../src/services/platform/PlatformConfigService');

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

  it('shows the original links until the admin saves, then exactly what was saved', () => {
    expect(normalizeSocialLinks(undefined)).toEqual(DEFAULT_SOCIAL_LINKS);
    expect(normalizeSocialLinks({ facebook: 'https://facebook.com/new', x: '' })).toEqual({
      ...DEFAULT_SOCIAL_LINKS, facebook: 'https://facebook.com/new', x: '',
    });
    expect(normalizeSocialLinks({ youtube: 'javascript:alert(1)' }).youtube).toBe(DEFAULT_SOCIAL_LINKS.youtube);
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

  it('saves full addresses and keeps an emptied box empty', async () => {
    const { svc, saved } = makeSvc();
    await svc.updateSettings({ socialLinks: { facebook: 'facebook.com/new', youtube: '', instagram: ' https://instagram.com/new ', x: 'x.com/new' } }, 'admin1');
    expect(saved.socialLinks).toEqual({
      facebook: 'https://facebook.com/new', youtube: '', instagram: 'https://instagram.com/new', x: 'https://x.com/new',
    });
  });

  it.each([
    [{ facebook: 'not a link' }, /facebook link must be a web address/],
    [{ x: 'javascript:alert(1)' }, /x link must be a web address/],
    [{ orkut: 'https://orkut.com' }, /Unknown social link/],
    ['https://facebook.com', /must be an object/],
  ])('refuses %p and saves nothing', async (socialLinks, message) => {
    const { svc, saved } = makeSvc();
    await expect(svc.updateSettings({ socialLinks, helpline: '1800' }, 'admin1')).rejects.toThrow(message);
    expect(saved).toEqual({});
  });

  it('is part of the public storefront config', async () => {
    const svc = Object.create(PlatformConfigService.prototype);
    svc.getConfig = async () => ({ socialLinks: { instagram: '' } });
    svc.getShopStatusByTab = async () => ({});
    const config = await svc.getPublicConfig();
    expect(config.socialLinks).toEqual({ ...DEFAULT_SOCIAL_LINKS, instagram: '' });
  });
});
