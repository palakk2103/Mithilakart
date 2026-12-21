const mongoose = require('mongoose');
const { SavedForLaterService } = require('../../../src/services/engagement/SavedForLaterService');

const oid = () => new mongoose.Types.ObjectId();
const USER = oid();

// In-memory stand-ins for the repositories.
const makeRepo = () => {
  const rows = [];
  return {
    rows,
    findByUser: async () => [...rows].sort((a, b) => b.createdAt - a.createdAt),
    countByUser: async () => rows.length,
    findEntry: async (u, p, t) => rows.find((r) => String(r.productId) === String(p) && r.marketplaceTab === t) || null,
    upsertAdd: async (u, p, t, q, max) => {
      const ex = rows.find((r) => String(r.productId) === String(p) && r.marketplaceTab === t);
      if (ex) { ex.quantity = Math.min(max, ex.quantity + q); return ex; }
      const row = { userId: u, productId: p, marketplaceTab: t, quantity: Math.min(max, q), createdAt: new Date(rows.length + 1) };
      rows.push(row);
      return row;
    },
    removeEntry: async (u, p, t) => { const i = rows.findIndex((r) => String(r.productId) === String(p) && r.marketplaceTab === t); if (i >= 0) rows.splice(i, 1); },
  };
};

const build = ({ products = [], listings = [] } = {}) => {
  const repo = makeRepo();
  const svc = new SavedForLaterService({
    savedForLaterRepository: repo,
    productRepository: {
      findPublic: async (f) => products.filter((p) => f._id.$in.map(String).includes(String(p._id))),
      findPublicById: async (id) => products.find((p) => String(p._id) === String(id)) || null,
    },
    marketplaceListingRepository: {
      findPublic: async (f) => listings.filter((l) => f.productId.$in.map(String).includes(String(l.productId))).sort((a, b) => a.price - b.price),
    },
  });
  return { svc, repo };
};

const product = (title, stock = 10) => ({ _id: oid(), title, brand: 'B', images: [{ url: `/${title}.png` }], stock, rating: 4 });
const listing = (p, tab, price, mrp = price + 50) => ({ _id: oid(), productId: p._id, marketplaceTab: tab, price, mrp });

describe('SavedForLaterService', () => {
  it('lists each entry under the tab it was saved from, with that tab\'s own price', async () => {
    const p = product('Earbuds');
    const { svc } = build({ products: [p], listings: [listing(p, 'mithilakart', 2499), listing(p, 'quick_shop', 2299)] });
    await svc.add(USER, { productId: p._id, marketplaceTab: 'quick_shop', quantity: 2 });
    const { items, counts } = await svc.list(USER);
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ productId: String(p._id), marketplaceTab: 'quick_shop', quantity: 2, price: 2299, unavailable: false });
    expect(counts).toEqual({ mithilakart: 0, quick_shop: 1, mithilak: 0, groceries_fresh: 0 });
  });

  it('keeps the same product saved separately in two tabs', async () => {
    const p = product('Wallet');
    const { svc } = build({ products: [p], listings: [listing(p, 'mithilakart', 799), listing(p, 'mithilak', 849)] });
    await svc.add(USER, { productId: p._id, marketplaceTab: 'mithilakart', quantity: 1 });
    await svc.add(USER, { productId: p._id, marketplaceTab: 'mithilak', quantity: 3 });
    const { items, counts } = await svc.list(USER);
    expect(items.map((i) => [i.marketplaceTab, i.quantity, i.price]).sort()).toEqual([['mithilak', 3, 849], ['mithilakart', 1, 799]]);
    expect(counts.mithilakart).toBe(1);
    expect(counts.mithilak).toBe(1);
  });

  it('saving the same product in the same tab again adds the quantities (max 99)', async () => {
    const p = product('Atta');
    const { svc } = build({ products: [p], listings: [listing(p, 'groceries_fresh', 255)] });
    await svc.add(USER, { productId: p._id, marketplaceTab: 'groceries_fresh', quantity: 2 });
    const r = await svc.add(USER, { productId: p._id, marketplaceTab: 'groceries_fresh', quantity: 3 });
    expect(r.quantity).toBe(5);
    const big = await svc.add(USER, { productId: p._id, marketplaceTab: 'groceries_fresh', quantity: 99 });
    expect(big.quantity).toBe(99);
    expect((await svc.list(USER)).items).toHaveLength(1);
  });

  it('remove takes it out of that tab only and is idempotent', async () => {
    const p = product('Oil');
    const { svc } = build({ products: [p], listings: [listing(p, 'mithilakart', 245), listing(p, 'quick_shop', 240)] });
    await svc.add(USER, { productId: p._id, marketplaceTab: 'mithilakart' });
    await svc.add(USER, { productId: p._id, marketplaceTab: 'quick_shop' });
    await svc.remove(USER, p._id, 'quick_shop');
    await svc.remove(USER, p._id, 'quick_shop'); // second time: nothing happens, no error
    const { items } = await svc.list(USER);
    expect(items.map((i) => i.marketplaceTab)).toEqual(['mithilakart']);
  });

  it('flags an item whose tab no longer sells it, and skips deleted products', async () => {
    const p = product('Gone');
    const { svc, repo } = build({ products: [p], listings: [listing(p, 'mithilak', 100)] });
    await svc.add(USER, { productId: p._id, marketplaceTab: 'quick_shop' }); // no quick_shop listing
    repo.rows.push({ userId: USER, productId: oid(), marketplaceTab: 'mithilak', quantity: 1, createdAt: new Date(99) }); // product deleted
    const { items } = await svc.list(USER);
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ unavailable: true, stock: 0 });
  });

  it('rejects a missing/unknown tab and an unknown product', async () => {
    const p = product('X');
    const { svc } = build({ products: [p], listings: [] });
    await expect(svc.add(USER, { productId: p._id })).rejects.toThrow(/which cart/i);
    await expect(svc.add(USER, { productId: p._id, marketplaceTab: 'nope' })).rejects.toThrow(/which cart/i);
    await expect(svc.add(USER, { productId: oid(), marketplaceTab: 'mithilak' })).rejects.toThrow(/not found/i);
  });

  it('clamps a silly quantity', async () => {
    const p = product('Y');
    const { svc } = build({ products: [p], listings: [listing(p, 'mithilak', 10)] });
    expect((await svc.add(USER, { productId: p._id, marketplaceTab: 'mithilak', quantity: -5 })).quantity).toBe(1);
    expect((await svc.add(USER, { productId: oid(), marketplaceTab: 'mithilak' }).catch(() => ({ quantity: 'rejected' }))).quantity).toBe('rejected');
  });
});
