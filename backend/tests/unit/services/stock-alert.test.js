const { DEFAULT_STOCK_ALERT, normalizeStockAlert } = require('../../../src/constants/stockAlert');
const { AdminPlatformSettingsService } = require('../../../src/services/admin/AdminPlatformSettingsService');
const { PlatformConfigService } = require('../../../src/services/platform/PlatformConfigService');

describe('sold-out and notify-me wording', () => {
  it('uses the original words until the admin writes their own, box by box', () => {
    expect(normalizeStockAlert(undefined)).toEqual(DEFAULT_STOCK_ALERT);
    expect(normalizeStockAlert({ soldOutText: ' Khatam ', buttonText: '' })).toEqual({ ...DEFAULT_STOCK_ALERT, soldOutText: 'Khatam' });
    expect(normalizeStockAlert({ message: '<b>hi</b>' }).message).toBe(DEFAULT_STOCK_ALERT.message);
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

  it('saves the admin words', async () => {
    const { svc, saved } = makeSvc();
    await svc.updateSettings({ stockAlert: { ...DEFAULT_STOCK_ALERT, alertOnText: 'Alert Set' } }, 'admin1');
    expect(saved.stockAlert.alertOnText).toBe('Alert Set');
  });

  it.each([
    [{ buttonText: 'x'.repeat(21) }, /buttonText must be up to 20 characters/],
    [{ message: '<script>' }, /message must be up to 90 characters/],
    [{ soldOutText: 5 }, /soldOutText must be up to 20 characters/],
    [{ other: 'x' }, /Unknown sold-out text/],
    ['Sold Out', /must be an object/],
  ])('refuses %p and saves nothing', async (stockAlert, message) => {
    const { svc, saved } = makeSvc();
    await expect(svc.updateSettings({ stockAlert }, 'admin1')).rejects.toThrow(message);
    expect(saved).toEqual({});
  });

  it('is part of the public storefront config', async () => {
    const svc = Object.create(PlatformConfigService.prototype);
    svc.getConfig = async () => ({ stockAlert: { buttonText: 'Tell Me' } });
    svc.getShopStatusByTab = async () => ({});
    const config = await svc.getPublicConfig();
    expect(config.stockAlert).toEqual({ ...DEFAULT_STOCK_ALERT, buttonText: 'Tell Me' });
  });
});
