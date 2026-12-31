const User = require('../../models/User');
const Order = require('../../models/Order');
const Product = require('../../models/Product');
const Seller = require('../../models/Seller');
const Category = require('../../models/Category');
const { hasAllPermissions } = require('../../policies');
const { cleanTerm, textSearchFilter } = require('../../utils/adminSearch');

const MIN_LENGTH = 2;
const PER_GROUP = 5;
// Looked at before ranking, so the record actually named is not pushed out by newer partial matches.
const POOL = 100;

/** 0 = named exactly what was typed, 1 = starts with it, 2 = a word starts with it, 3 = anything else. */
const rank = (title, term) => {
  const t = String(title || '').toLowerCase();
  const q = term.toLowerCase();
  if (t === q) return 0;
  if (t.startsWith(q)) return 1;
  return t.includes(` ${q}`) ? 2 : 3;
};

/** "+91 98765 43210" → "9876543210": phone numbers are stored without spaces or country code. */
const asPhone = (term) => (/^\+?[\d\s-]{6,}$/.test(term) ? term.replace(/\D/g, '').slice(-10) : term);

/**
 * The search box at the top of the admin panel: a few matching records of each
 * kind. A sub-admin only gets the kinds their permissions already let them open.
 */
class AdminSearchService {
  async search(raw, permissions = []) {
    const term = asPhone(cleanTerm(raw));
    const empty = { customers: [], orders: [], products: [], sellers: [], categories: [] };
    if (term.length < MIN_LENGTH) return empty;
    const can = (permission) => hasAllPermissions(permissions, [permission]);
    const live = (filter) => ({ deletedAt: null, ...filter });
    // Best name match first; newest first among equals.
    const top = async (model, filter, select) => {
      const found = await model.find(filter).select(select).sort({ createdAt: -1 }).limit(POOL).lean();
      const title = (d) => d.storeName || d.title || d.name || d.orderNumber;
      return found.sort((a, b) => rank(title(a), term) - rank(title(b), term)).slice(0, PER_GROUP);
    };

    const [customers, products, sellers, categories] = await Promise.all([
      can('users.view')
        ? top(User, live(textSearchFilter(term, ['customerId', 'name', 'email', 'phone'])), 'customerId name email phone')
        : [],
      can('products.view')
        ? top(Product, live(textSearchFilter(term, ['title', 'brand', 'sku', 'tags'])), 'title sku stock status')
        : [],
      can('sellers.view')
        ? top(Seller, live(textSearchFilter(term, ['name', 'storeName', 'email', 'phone'])), 'name storeName email phone')
        : [],
      can('categories.view')
        ? top(Category, live(textSearchFilter(term, ['name', 'slug'])), 'name slug')
        : [],
    ]);
    // By order number, or by the name / phone the order is being delivered to.
    const orders = can('orders.view')
      ? await top(Order, live(textSearchFilter(term, ['orderNumber', 'addressSnapshot.name', 'addressSnapshot.phone'])), 'orderNumber status total addressSnapshot.name')
      : [];

    const id = (doc) => String(doc._id);
    return {
      customers: customers.map((u) => ({ id: id(u), title: u.name || u.phone || u.email || 'Customer', detail: [u.customerId, u.phone, u.email].filter(Boolean).join(' · ') })),
      orders: orders.map((o) => ({ id: id(o), title: o.orderNumber, detail: [o.addressSnapshot?.name, o.status, `₹${o.total || 0}`].filter(Boolean).join(' · ') })),
      products: products.map((p) => ({ id: id(p), title: p.title, detail: [p.sku, `Stock ${p.stock || 0}`, p.status].filter(Boolean).join(' · ') })),
      sellers: sellers.map((s) => ({ id: id(s), title: s.storeName || s.name, detail: [s.name, s.phone, s.email].filter(Boolean).join(' · ') })),
      categories: categories.map((c) => ({ id: id(c), title: c.name, detail: c.slug || '' })),
    };
  }
}

module.exports = { AdminSearchService };
