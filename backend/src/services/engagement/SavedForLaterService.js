const { BaseService } = require('../../core/BaseService');
const { AppError } = require('../../utils/AppError');
const { MARKETPLACE_TAB_VALUES } = require('../../constants/marketplace');

const MAX_SAVED_ITEMS = 200;
const MAX_QTY = 99;
const isId = (v) => require('mongoose').Types.ObjectId.isValid(String(v || ''));

/**
 * Products a shopper set aside from a cart. Every entry belongs to one tab only: it is listed under the tab
 * it was saved from, with that tab's own live price / stock, and moving it back goes to that tab's cart.
 */
class SavedForLaterService extends BaseService {
  constructor({ savedForLaterRepository, productRepository, marketplaceListingRepository }) {
    super();
    this.repo = savedForLaterRepository;
    this.products = productRepository;
    this.listings = marketplaceListingRepository;
  }

  /** Newest first; each entry carries the card fields the storefront needs. */
  async list(userId) {
    const rows = await this.repo.findByUser(userId, { sort: { createdAt: -1 }, limit: MAX_SAVED_ITEMS });
    if (!rows.length) return { items: [], counts: this._counts([]) };

    const ids = [...new Set(rows.map((r) => String(r.productId)))];
    const [products, listings] = await Promise.all([
      this.products.findPublic({ _id: { $in: ids } }, { limit: ids.length }),
      this.listings.findPublic({ productId: { $in: ids } }, { limit: ids.length * 12, sort: { price: 1 } }),
    ]);
    const productOf = new Map(products.map((p) => [String(p._id), p]));
    // Cheapest live listing of each (product, tab).
    const listingOf = new Map();
    listings.forEach((l) => {
      const k = `${l.productId}:${l.marketplaceTab}`;
      if (!listingOf.has(k)) listingOf.set(k, l);
    });

    const items = [];
    rows.forEach((r) => {
      const pid = String(r.productId);
      const p = productOf.get(pid);
      if (!p) return; // the product no longer exists
      const l = listingOf.get(`${pid}:${r.marketplaceTab}`);
      const image = Array.isArray(p.images) ? (p.images[0]?.url || p.images[0] || null) : null;
      const stock = l ? Number(p.stock) || 0 : 0;
      items.push({
        id: pid,
        productId: pid,
        listingId: l ? String(l._id) : null,
        marketplaceTab: r.marketplaceTab,
        quantity: r.quantity || 1,
        savedAt: r.createdAt,
        name: p.title,
        title: p.title,
        brand: p.brand || null,
        image: typeof image === 'string' ? image : null,
        price: l ? l.price : Number(p.price) || 0,
        mrp: l ? l.mrp : Number(p.mrp) || 0,
        rating: Number(p.rating) > 0 ? Number(p.rating) : 0,
        stock,
        maxOrderQuantity: l?.maxOrderQuantity || null,
        // Still saved, but this tab does not sell it any more: the shopper can only delete it.
        unavailable: !l,
      });
    });
    return { items, counts: this._counts(items) };
  }

  _counts(items) {
    const counts = Object.fromEntries(MARKETPLACE_TAB_VALUES.map((t) => [t, 0]));
    items.forEach((i) => { counts[i.marketplaceTab] = (counts[i.marketplaceTab] || 0) + 1; });
    return counts;
  }

  async add(userId, { productId, marketplaceTab, quantity = 1 }) {
    if (!MARKETPLACE_TAB_VALUES.includes(marketplaceTab)) throw AppError.validation('Choose which cart this item is from');
    const product = await this.products.findPublicById(productId);
    if (!product) throw AppError.notFound('Product not found');
    const qty = Math.min(MAX_QTY, Math.max(1, Math.floor(Number(quantity)) || 1));

    const existing = await this.repo.findEntry(userId, product._id, marketplaceTab);
    if (!existing && (await this.repo.countByUser(userId)) >= MAX_SAVED_ITEMS) {
      throw AppError.conflict(`You can keep up to ${MAX_SAVED_ITEMS} items saved for later`);
    }
    const saved = await this.repo.upsertAdd(userId, product._id, marketplaceTab, qty, MAX_QTY);
    return { productId: String(product._id), marketplaceTab, quantity: saved.quantity };
  }

  async remove(userId, productId, marketplaceTab) {
    if (!isId(productId) || !MARKETPLACE_TAB_VALUES.includes(marketplaceTab)) return { removed: true };
    // The request may carry a sku / catalog key, so resolve the real product first (like the wishlist does).
    const product = await this.products.findPublicById(productId);
    await this.repo.removeEntry(userId, product ? product._id : productId, marketplaceTab);
    return { removed: true }; // already gone is fine: idempotent
  }
}

module.exports = { SavedForLaterService, MAX_SAVED_ITEMS };
