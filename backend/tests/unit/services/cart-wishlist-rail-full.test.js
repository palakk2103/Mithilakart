const mongoose = require('mongoose');
const { CartRecommendationService } = require('../../../src/services/cart/CartRecommendationService');

const oid = () => new mongoose.Types.ObjectId();
const TABS = ['mithilakart', 'quick_shop', 'mithilak', 'groceries_fresh'];

// 34 wishlist products: product i is sold in tab i%4, and every 3rd product is ALSO sold in mithilakart
// (at another price), so the tabs overlap like real data does.
const build = (n = 34, itemsPerRail = 10) => {
  const ids = Array.from({ length: n }, () => oid());
  const products = ids.map((id, i) => ({ _id: id, title: `P${i}`, images: [{ url: `/p${i}.png` }], stock: 10, rating: 4 }));
  const tabsOf = (i) => [...new Set([TABS[i % 4], ...(i % 3 === 0 ? ['mithilakart'] : [])])];
  const listings = ids.flatMap((id, i) => tabsOf(i).map((t) => ({
    _id: oid(), productId: id, marketplaceTab: t, price: 10 + i + (t === 'mithilakart' ? 1000 : 0), mrp: 2000 + i, publishedAt: new Date(2026, 0, i + 1),
  })));
  const match = (doc, f) => Object.entries(f).every(([k, v]) => {
    if (v && typeof v === 'object' && v.$in) return v.$in.map(String).includes(String(doc[k]));
    return String(doc[k]) === String(v);
  });
  const repo = (rows) => ({ findPublic: async (f = {}) => rows.filter((r) => match(r, f)), find: async (f = {}) => rows.filter((r) => match(r, f)) });
  const svc = new CartRecommendationService({
    marketplaceListingRepository: repo(listings),
    productRepository: repo(products),
    orderItemRepository: { ...repo([]), model: { aggregate: async () => [] } },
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
  const soldIn = (t) => ids.filter((_, i) => tabsOf(i).includes(t)).map(String);
  return { svc, ids, soldIn };
};

describe('cart "My Wishlist" rail = the wishlist items of THIS tab, all of them', () => {
  it.each(TABS)('%s cart shows exactly the wishlist items sold in that tab (not cut to itemsPerRail, not other tabs)', async (tab) => {
    const { svc, soldIn } = build(34, 5);
    const { rails } = await svc.getRails({ userId: String(oid()), marketplaceTab: tab });
    const wl = rails.find((r) => r.key === 'wishlist');
    const expected = soldIn(tab);
    expect(expected.length).toBeGreaterThan(5); // more than itemsPerRail, so a cut would show
    expect(wl.items.map((i) => i.productId).sort()).toEqual([...expected].sort());
    wl.items.forEach((i) => expect(i.marketplaceTab).toBe(tab)); // so "Move to cart" goes into this very cart
  });

  it('an item sold in two tabs shows that tab\'s own price on each cart', async () => {
    const { svc, ids } = build(34, 5);
    const both = String(ids[0]); // i=0: sold in mithilakart (own tab) only via i%4=0 -> also mithilakart; use i=3 (quick/groceries + mithilakart)
    const three = String(ids[3]);
    const mk = await svc.getRails({ userId: String(oid()), marketplaceTab: 'mithilakart' });
    const fr = await svc.getRails({ userId: String(oid()), marketplaceTab: 'groceries_fresh' });
    const priceOn = (r) => r.rails.find((x) => x.key === 'wishlist').items.find((i) => i.productId === three).price;
    expect(priceOn(mk)).toBe(10 + 3 + 1000);
    expect(priceOn(fr)).toBe(10 + 3);
    expect(both).toBeTruthy();
  });

  it('the other rails keep the admin itemsPerRail limit', async () => {
    const { svc } = build(34, 5);
    const { rails } = await svc.getRails({ userId: String(oid()), marketplaceTab: 'mithilakart' });
    expect(rails.find((r) => r.key === 'new').items.length).toBeLessThanOrEqual(5);
    expect(rails.find((r) => r.key === 'wishlist').items.length).toBeGreaterThan(5);
  });

  it('the wishlist PAGE source still returns every product of every tab', async () => {
    const { svc, ids } = build(34, 5);
    const page = await svc.getRail({ userId: String(oid()), marketplaceTab: 'mithilak', railKey: 'wishlist' });
    expect(page.items.map((i) => i.productId).sort()).toEqual(ids.map(String).sort());
  });
});
