/**
 * Client bug: "Share Cart" produced a huge base64 link that was unusable in WhatsApp.
 * The link is now a short random token backed by a server-side snapshot.
 */
const { CartService } = require('../../../src/services/cart/CartService');

function buildService({ carts = {} } = {}) {
  const store = new Map();
  Object.entries(carts).forEach(([tab, items]) => {
    store.set(`cart:customer:user-1:${tab}`, JSON.stringify({ items, marketplaceTab: tab }));
  });

  const redis = {
    get: jest.fn(async (k) => store.get(k) ?? null),
    set: jest.fn(async (k, v) => { store.set(k, v); }),
    del: jest.fn(async (k) => { store.delete(k); }),
  };

  const service = new CartService({
    redisClient: redis,
    productRepository: { getAvailableStock: () => 99 },
    pricingService: { calculateTotals: jest.fn(async () => ({ subtotal: 0, total: 0 })) },
    marketplaceListingService: null,
  });
  // Hydration needs the catalogue; the share only reads name/price/image, so feed them straight in.
  service._hydrateCartItems = jest.fn(async (items) => items.map((it) => ({
    ...it, name: it.name || 'Product', price: it.unitPrice, image: it.image || null,
  })));
  return { service, redis, store };
}

const line = (id, qty = 1, extra = {}) => ({
  itemKey: `${id}:`, productId: id, listingId: null, quantity: qty, unitPrice: 50, name: `Item ${id}`, ...extra,
});

describe('CartService share links', () => {
  it('creates a short token and stores a privacy-safe snapshot of the requested carts', async () => {
    const { service, store } = buildService({
      carts: { quick_shop: [line('a1', 2), line('a2')], mithilakart: [line('b1')] },
    });

    const res = await service.createShare({ userId: 'user-1', tabs: ['quick_shop', 'mithilakart'] });

    expect(res.token).toMatch(/^[A-Za-z0-9_-]{12}$/);
    expect(res.itemCount).toBe(3);
    const saved = JSON.parse(store.get(`cart:share:${res.token}`));
    expect(saved.ownerId).toBe('user-1');
    expect(saved.items.map((i) => [i.productId, i.qty, i.tab])).toEqual([
      ['a1', 2, 'quick_shop'], ['a2', 1, 'quick_shop'], ['b1', 1, 'mithilakart'],
    ]);
    // nothing but product data is stored
    expect(Object.keys(saved.items[0]).sort()).toEqual(['image', 'listingId', 'name', 'price', 'productId', 'qty', 'tab']);
  });

  it('refuses to share an empty cart and requires a logged-in owner', async () => {
    const { service } = buildService();
    await expect(service.createShare({ userId: 'user-1', tabs: ['quick_shop'] })).rejects.toThrow(/empty/i);
    await expect(service.createShare({ userId: null, tabs: [] })).rejects.toThrow(/log in/i);
  });

  it('lets anyone read a list by token, and rejects unknown or malformed tokens', async () => {
    const { service } = buildService({ carts: { quick_shop: [line('a1')] } });
    const { token } = await service.createShare({ userId: 'user-1', tabs: ['quick_shop'] });

    const shared = await service.getShare(token);
    expect(shared.items).toHaveLength(1);
    // the link remembers which tab's cart it was shared from
    expect(shared.sourceTab).toBe('quick_shop');
    await expect(service.getShare('does-not-exist-xx')).rejects.toThrow(/expired|turned off/i);
    await expect(service.getShare('../etc/passwd')).rejects.toThrow(/expired|turned off/i);
  });

  it('only the owner can turn a link off, and it stops working afterwards', async () => {
    const { service } = buildService({ carts: { quick_shop: [line('a1')] } });
    const { token } = await service.createShare({ userId: 'user-1', tabs: ['quick_shop'] });

    await expect(service.revokeShare({ userId: 'someone-else', token })).rejects.toThrow(/own/i);
    await expect(service.getShare(token)).resolves.toBeTruthy();

    await service.revokeShare({ userId: 'user-1', token });
    await expect(service.getShare(token)).rejects.toThrow(/expired|turned off/i);
  });
});
