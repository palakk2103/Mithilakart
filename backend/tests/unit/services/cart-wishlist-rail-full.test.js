const mongoose = require('mongoose');
const { CartRecommendationService } = require('../../../src/services/cart/CartRecommendationService');

const oid = () => new mongoose.Types.ObjectId();
const TABS = ['mithilakart', 'quick_shop', 'mithilak', 'groceries_fresh'];

const build = (n, itemsPerRail) => {
  const ids = Array.from({ length: n }, () => oid());
  const products = ids.map((id, i) => ({ _id: id, title: `P${i}`, images: [{ url: `/p${i}.png` }], stock: 10, rating: 4 }));
  // every wishlist product is live in one tab, spread over all four tabs
  const listings = ids.map((id, i) => ({ _id: oid(), productId: id, marketplaceTab: TABS[i % 4], price: 10 + i, mrp: 20 + i, publishedAt: new Date(2026, 0, i + 1) }));
  const match = (doc, f) => Object.entries(f).every(([k, v]) => {
    if (v && typeof v === 'object' && v.$in) return v.$in.map(String).includes(String(doc[k]));
    return String(doc[k]) === String(v);
  });
  const repo = (rows) => ({ findPublic: async (f = {}) => rows.filter((r) => match(r, f)), find: async (f = {}) => rows.filter((r) => match(r, f)) });
  const svc = new CartRecommendationService({
    marketplaceListingRepository: repo(listings),
    productRepository: repo(products),
    orderItemRepository: { ...repo([]), model: { aggregate: async () => [] } },
    // newest first, like the real repository
    wishlistRepository: { findByUser: async () => ids.map((id, i) => ({ productId: id, marketplaceTab: TABS[i % 4] })) },
    platformConfigService: {
      getConfig: async () => ({
        cartRails: {
          itemsPerRail,
          rails: [
            { key: 'wishlist', title: 'My Wishlist', enabled: true, source: 'wishlist' },
            { key: 'new', title: 'New', enabled: true, source: 'new_arrivals' },
          ],
        },
      }),
    },
  });
  return { svc, ids };
};

describe('cart "My Wishlist" rail slides through the whole wishlist', () => {
  it.each(TABS)('shows all 34 wishlist items on the %s cart, not just itemsPerRail (10)', async (tab) => {
    const { svc, ids } = build(34, 10);
    const { rails } = await svc.getRails({ userId: String(oid()), marketplaceTab: tab });
    const wl = rails.find((r) => r.key === 'wishlist');
    expect(wl.items).toHaveLength(34);
    expect(new Set(wl.items.map((i) => i.productId))).toEqual(new Set(ids.map(String)));
  });

  it('the other rails keep the admin itemsPerRail limit', async () => {
    const { svc } = build(34, 10);
    const { rails } = await svc.getRails({ userId: String(oid()), marketplaceTab: 'quick_shop' });
    const other = rails.find((r) => r.key === 'new');
    expect(other.items.length).toBeLessThanOrEqual(10);
    expect(rails.find((r) => r.key === 'wishlist').items.length).toBeGreaterThan(10);
  });

  it('the wishlist rail and the wishlist page list the same products', async () => {
    const { svc } = build(25, 10);
    const { rails } = await svc.getRails({ userId: String(oid()), marketplaceTab: 'mithilak' });
    const page = await svc.getRail({ userId: String(oid()), marketplaceTab: 'mithilak', railKey: 'wishlist' });
    expect(rails.find((r) => r.key === 'wishlist').items.map((i) => i.productId)).toEqual(page.items.map((i) => i.productId));
  });
});
