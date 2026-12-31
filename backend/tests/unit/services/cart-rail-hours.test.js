const mongoose = require('mongoose');
const { CartRecommendationService } = require('../../../src/services/cart/CartRecommendationService');
const { AdminPlatformSettingsService } = require('../../../src/services/admin/AdminPlatformSettingsService');
const { isRailShowing, clockLabel } = require('../../../src/services/cart/railHours');
const { DEFAULT_CART_RAILS } = require('../../../src/constants/checkoutContent');

const oid = () => new mongoose.Types.ObjectId();
const ist = (hhmm) => new Date(`2026-12-31T${hhmm}:00+05:30`);

describe('cart rails that show only in certain hours', () => {
  const late = DEFAULT_CART_RAILS.rails.find((r) => r.key === 'late_evening');

  it.each([
    ['11:00', false],
    ['20:59', false],
    ['21:00', true],
    ['23:59', true],
    ['00:30', true],
    ['03:59', true],
    ['04:00', false],
  ])('Late Evening at %s India time → %s', (time, shown) => {
    expect(isRailShowing(late, ist(time))).toBe(shown);
  });

  it('applies to a rail the admin saved before hours existed, and can be cleared', () => {
    const saved = { key: 'late_evening', title: 'Late Evening Products', source: 'manual' };
    expect(isRailShowing(saved, ist('11:00'))).toBe(false);
    expect(isRailShowing({ ...saved, showFrom: '', showTo: '' }, ist('11:00'))).toBe(true);
    expect(isRailShowing({ ...saved, showFrom: '10:00', showTo: '12:00' }, ist('11:00'))).toBe(true);
    expect(isRailShowing({ key: 'wishlist' }, ist('11:00'))).toBe(true);
    expect([clockLabel('21:00'), clockLabel('04:30'), clockLabel('00:00')]).toEqual(['9 PM', '4:30 AM', '12 AM']);
  });

  it('leaves the rail out by day and says when it returns on "View All"', async () => {
    const id = oid();
    const listing = { _id: oid(), productId: id, marketplaceTab: 'mithilakart', price: 100, mrp: 150 };
    const service = new CartRecommendationService({
      marketplaceListingRepository: { findPublic: async () => [listing] },
      productRepository: { findPublic: async () => [{ _id: id, title: 'Gift', stock: 5, images: [] }] },
      orderItemRepository: {},
      platformConfigService: { getConfig: async () => ({ cartRails: { rails: [{ key: 'late_evening', title: 'Late Evening Products', source: 'new_arrivals' }] } }) },
    });
    const ask = { userId: String(oid()), marketplaceTab: 'mithilakart' };

    expect((await service.getRails({ ...ask, now: ist('11:00') })).rails).toEqual([]);
    expect((await service.getRails({ ...ask, now: ist('21:30') })).rails.map((r) => r.key)).toEqual(['late_evening']);

    const byDay = await service.getRail({ ...ask, railKey: 'late_evening', now: ist('11:00') });
    expect(byDay).toMatchObject({ items: [], closedMessage: 'Available from 9 PM to 4 AM' });
    expect((await service.getRail({ ...ask, railKey: 'late_evening', now: ist('22:00') })).items).toHaveLength(1);
  });

  it('admin save checks the times', () => {
    const svc = new AdminPlatformSettingsService({});
    const save = (extra, key = 'late_evening') => () => svc._validateCheckoutSettings({ cartRails: { rails: [{ key, title: 'X', source: 'manual', ...extra }] } });
    expect(save({})).not.toThrow();
    expect(save({ showFrom: '20:00', showTo: '02:00' })).not.toThrow();
    expect(save({ showFrom: '', showTo: '' })).not.toThrow();
    expect(save({ showFrom: '9pm', showTo: '04:00' })).toThrow(/HH:MM/);
    expect(save({ showFrom: '', showTo: '04:00' })).toThrow(/both show times/);
    expect(save({ showFrom: '10:00' }, 'quick_grabs')).toThrow(/both show times/);
  });
});
