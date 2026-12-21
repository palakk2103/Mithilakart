const { normalizeWhatsappNumber } = require('../../../src/utils/whatsappNumber');
const { AdminPlatformSettingsService } = require('../../../src/services/admin/AdminPlatformSettingsService');
const { PlatformConfigService } = require('../../../src/services/platform/PlatformConfigService');
const { DEFAULT_PLATFORM_SETTINGS } = require('../../../src/constants/platformSettings');

describe('support WhatsApp number', () => {
  it.each([
    ['919876500000', '919876500000'],
    ['+91 98765-00000', '919876500000'],
    ['+91 (98765) 00000', '919876500000'],
    ['9876500000', '919876500000'], // bare Indian mobile -> country code added
    ['09876500000', '919876500000'], // leading 0 dropped
    ['+1 415 555 2671', '14155552671'],
    [919876500000, '919876500000'],
    ['  ', ''],
    ['', ''],
    [null, ''],
    [undefined, ''],
  ])('normalises %p -> %p', (input, out) => {
    expect(normalizeWhatsappNumber(input)).toBe(out);
  });

  it.each(['abc', '98765', '12345678901234567', '91 98765 4321x', '+', '1800-CALL-NOW', {}, [], true])('rejects %p', (input) => {
    expect(normalizeWhatsappNumber(input)).toBeNull();
  });

  it('is empty by default (no dummy number ships with the app)', () => {
    expect(DEFAULT_PLATFORM_SETTINGS.supportWhatsapp).toBe('');
  });

  describe('admin save', () => {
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

    it('stores the number as plain digits', async () => {
      const { svc, saved } = makeSvc();
      await svc.updateSettings({ supportWhatsapp: '+91 98765 00000' }, 'admin1');
      expect(saved.supportWhatsapp).toBe('919876500000');
    });

    it('clears the number with an empty value', async () => {
      const { svc, saved } = makeSvc();
      await svc.updateSettings({ supportWhatsapp: '' }, 'admin1');
      expect(saved.supportWhatsapp).toBe('');
    });

    it('refuses something that is not a phone number and saves nothing', async () => {
      const { svc, saved } = makeSvc();
      await expect(svc.updateSettings({ supportWhatsapp: 'call me', helpline: '1800' }, 'admin1')).rejects.toThrow(/Support WhatsApp Number/);
      expect(saved).toEqual({});
    });

    it('other settings are saved exactly as before', async () => {
      const { svc, saved } = makeSvc();
      await svc.updateSettings({ helpline: '+91 1800 000 0000' }, 'admin1');
      expect(saved).toEqual({ helpline: '+91 1800 000 0000' });
    });
  });

  it('public config exposes the number (empty when not set)', async () => {
    const make = (cfg) => {
      const svc = Object.create(PlatformConfigService.prototype);
      svc.getConfig = async () => cfg;
      return svc;
    };
    expect((await make({ supportWhatsapp: '919876500000' }).getPublicConfig()).supportWhatsapp).toBe('919876500000');
    expect((await make({}).getPublicConfig()).supportWhatsapp).toBe('');
  });
});
