const fs = require('fs');
const os = require('os');
const path = require('path');
const { DEFAULT_FLASH_SCREENS, normalizeFlashScreens, flashScreensError } = require('../../../src/constants/flashScreens');
const { AdminPlatformSettingsService } = require('../../../src/services/admin/AdminPlatformSettingsService');
const { PlatformConfigService } = require('../../../src/services/platform/PlatformConfigService');
const { looksLikeVideo } = require('../../../src/middleware/flashVideoUpload');

const valid = () => JSON.parse(JSON.stringify(DEFAULT_FLASH_SCREENS));
const changed = (change) => { const v = valid(); change(v); return v; };

describe('flash screens', () => {
  it('starts with the coming soon banner on all four sections and no video', () => {
    const out = normalizeFlashScreens(undefined);
    expect(Object.keys(out.tabs)).toEqual(['mithilakart', 'mithilak', 'quick_shop', 'groceries_fresh']);
    Object.values(out.tabs).forEach((banner) => expect(banner).toMatchObject({ enabled: true, imageUrl: '/flash/coming-soon.jpg' }));
    expect(out.intro).toEqual({ enabled: true, bannerSeconds: 3, videoUrl: '', skipAfterSeconds: 35, repeat: 'launch' });
  });

  it('keeps a removed picture removed and a section switched off', () => {
    const out = normalizeFlashScreens(changed((v) => { v.tabs.mithilak.imageUrl = ''; v.tabs.quick_shop.enabled = false; }));
    expect(out.tabs.mithilak.imageUrl).toBe('');
    expect(out.tabs.quick_shop.enabled).toBe(false);
  });

  it('keeps the shape the admin picked and ignores one that is not on the list', async () => {
    expect(normalizeFlashScreens(undefined).tabs.mithilak.shape).toBe('');
    expect(normalizeFlashScreens(changed((v) => { v.tabs.mithilak.shape = '5:7'; })).tabs.mithilak.shape).toBe('');
    const { svc } = makeSvc();
    for (const shape of ['3:4', '16:9', '4:3', '1:1', '2:1', '4:1']) {
      const out = await svc.updateFlashScreens(changed((v) => { v.tabs.mithilak.shape = shape; }), 'admin1');
      expect(out.tabs.mithilak.shape).toBe(shape);
    }
    await expect(svc.updateFlashScreens(changed((v) => { v.tabs.mithilak.shape = '5:7'; }), 'admin1')).rejects.toThrow(/listed shapes/);
  });

  it('replaces broken saved values with the defaults', () => {
    const out = normalizeFlashScreens({
      intro: { bannerSeconds: 99, skipAfterSeconds: '35', videoUrl: 'javascript:alert(1)', repeat: 'hourly' },
      tabs: { mithilakart: { imageUrl: '//evil.example/x.png', linkUrl: 'javascript:alert(1)', heading: '<b>x</b>' } },
    });
    expect(out.intro).toMatchObject({ bannerSeconds: 3, skipAfterSeconds: 35, videoUrl: '', repeat: 'launch' });
    expect(out.tabs.mithilakart).toMatchObject({ imageUrl: '/flash/coming-soon.jpg', linkUrl: '', heading: '' });
  });

  const makeSvc = () => {
    const saved = {};
    const svc = Object.create(AdminPlatformSettingsService.prototype);
    svc.platformSettingRepository = {
      findByKey: async (key) => (saved[key] ? { _id: key, value: saved[key] } : null),
      create: async ({ key, value }) => { saved[key] = value; return { key, value }; },
      updateById: async (key, { value }) => { saved[key] = value; return {}; },
    };
    svc.platformConfigService = { invalidateCache: async () => {} };
    return { svc, saved };
  };

  it('saves the admin choices and reads them back', async () => {
    const { svc } = makeSvc();
    const input = changed((v) => {
      v.intro = { enabled: true, bannerSeconds: 5, videoUrl: '/uploads/flash-video-1.mp4', skipAfterSeconds: 20, repeat: 'daily' };
      v.tabs.mithilak = { enabled: true, imageUrl: '/uploads/cms/a.png', width: 1200, height: 400, shape: '3:4', heading: ' Coming Soon ', linkUrl: '/deals' };
    });
    const out = await svc.updateFlashScreens(input, 'admin1');
    expect(out.intro).toEqual(input.intro);
    expect(out.tabs.mithilak).toEqual({ ...input.tabs.mithilak, heading: 'Coming Soon' });
  });

  it.each([
    [(v) => { v.intro.bannerSeconds = 0; }, /Banner seconds/],
    [(v) => { v.intro.bannerSeconds = ''; }, /Banner seconds/],
    [(v) => { v.intro.skipAfterSeconds = 181; }, /Close button seconds/],
    [(v) => { v.intro.videoUrl = 'javascript:alert(1)'; }, /Video address/],
    [(v) => { v.intro.repeat = 'never'; }, /how often/],
    [(v) => { v.tabs.other = v.tabs.mithilak; }, /Unknown section/],
    [(v) => { v.tabs.mithilak.imageUrl = 'data:text/html,x'; }, /banner image address/],
    [(v) => { v.tabs.mithilak.heading = 'x'.repeat(41); }, /heading/],
    [(v) => { v.tabs.mithilak.linkUrl = 'javascript:alert(1)'; }, /link must start/],
  ])('refuses a bad value (%#) and saves nothing', async (change, message) => {
    const { svc, saved } = makeSvc();
    await expect(svc.updateFlashScreens(changed(change), 'admin1')).rejects.toThrow(message);
    expect(saved).toEqual({});
  });

  it('refuses a missing body, also through the general settings save', async () => {
    const { svc, saved } = makeSvc();
    await expect(svc.updateFlashScreens(undefined, 'admin1')).rejects.toThrow();
    await expect(svc.updateSettings({ flashScreens: 'on' }, 'admin1')).rejects.toThrow(/intro and tabs/);
    expect(flashScreensError(null)).toBeTruthy();
    expect(saved).toEqual({});
  });

  it('is part of the public storefront config', async () => {
    const svc = Object.create(PlatformConfigService.prototype);
    svc.getConfig = async () => ({ flashScreens: changed((v) => { v.intro.bannerSeconds = 5; }) });
    const config = await svc.getPublicConfig();
    expect(config.flashScreens.intro.bannerSeconds).toBe(5);
  });

  it('accepts only real MP4 or WebM content', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'flash-video-'));
    const check = (name, bytes) => { const file = path.join(dir, name); fs.writeFileSync(file, bytes); return looksLikeVideo(file); };
    expect(check('a.mp4', Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftypisom'), Buffer.alloc(8)]))).toBe(true);
    expect(check('a.webm', Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0, 0, 0, 0, 0, 0, 0, 0]))).toBe(true);
    expect(check('b.mp4', Buffer.from('<html><script>x</script></html>'))).toBe(false);
    expect(check('c.mp4', Buffer.alloc(0))).toBe(false);
    fs.rmSync(dir, { recursive: true, force: true });
  });
});
