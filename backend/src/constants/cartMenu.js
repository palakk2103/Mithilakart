/**
 * Admin-editable "3-dots" Cart Options menu.
 *
 * Shape of the `cartMenu` platform setting:
 *   enabled – false hides the 3-dots button on the cart page
 *   title   – heading of the menu
 *   groups  – ordered; each group has a title and ordered rows
 *             { key, title, items: [{ key, enabled, label, sub, icon }] }
 *   tabs    – optional per-cart menu: { quick_shop: <same shape as above, without tabs> }.
 *             A cart without its own menu follows the main one.
 *
 * The rows are the cart's real actions, so an admin can show / hide, reorder, rename and
 * re-icon them but cannot invent new actions (custom links live in cartDesign.cartMenuLinks).
 * Rows keep to their own group; groups can be reordered. The defaults reproduce the menu
 * the storefront shipped with, so nothing changes until an admin saves.
 */
const TABS = ['mithilakart', 'quick_shop', 'mithilak', 'groceries_fresh'];

// Icons the admin can pick from (the storefront maps each key to a drawing).
const ICON_KEYS = [
  'heart', 'refresh', 'bookmark', 'gift', 'trash', 'tag', 'trending_down', 'bell', 'share', 'download',
  'help', 'file_text', 'shopping_bag', 'log_out', 'shopping_cart', 'star', 'truck', 'percent', 'wallet',
  'credit_card', 'clock', 'map_pin', 'phone', 'mail', 'info', 'shield', 'package', 'receipt', 'list',
  'home', 'user', 'settings', 'sparkles', 'thumbs_up',
];

const MAX_TITLE = 40;
const MAX_LABEL = 40;
const MAX_SUB = 80;

const row = (key, label, sub, icon) => ({ key, enabled: true, label, sub, icon });

const DEFAULT_GROUPS = [
  { key: 'personal', title: 'PERSONAL COLLECTION', items: [
    row('wishlist', 'My Wishlist', 'View saved items from all carts', 'heart'),
    row('saved_items', 'Saved for Later', 'View items saved for later purchase', 'bookmark'),
  ] },
  { key: 'management', title: 'CART MANAGEMENT', items: [
    row('merge', 'Merge Other Carts', 'Combine selected carts', 'refresh'),
    row('save_later', 'Save Cart for Later', 'Keep current or merged cart for future', 'bookmark'),
    row('move_all_wishlist', 'Move All to Wishlist', 'Save all items from selected cart', 'gift'),
    row('clear', 'Clear Cart', 'Remove all items from selected cart', 'trash'),
  ] },
  { key: 'offers', title: 'OFFERS & ALERTS', items: [
    row('coupon', 'Apply Coupon', 'Get additional discounts', 'tag'),
    row('price_drop', 'Price Drop Alerts', 'Get notified when prices decrease', 'trending_down'),
    row('back_in_stock', 'Back in Stock Alerts', 'Get notified when products are available', 'bell'),
  ] },
  { key: 'share', title: 'SHARE & DOWNLOAD', items: [
    row('share', 'Share Cart', 'Share shopping list with family and friends', 'share'),
    row('download_pdf', 'Download Shopping List', 'Download cart items as PDF', 'download'),
  ] },
  { key: 'help', title: 'HELP & POLICY', items: [
    row('help', 'Help & Support', 'Get assistance with your cart and orders', 'help'),
    row('policy', 'Return & Cancellation Policy', 'Know our return and cancellation terms', 'file_text'),
  ] },
  // The two buttons pinned at the bottom of the menu (no heading).
  { key: 'bottom', title: '', items: [
    row('continue_shopping', 'Continue Shopping', 'Explore more products', 'shopping_bag'),
    row('exit_cart', 'Exit Cart', 'Return to MithilaKart Home', 'log_out'),
  ] },
];

const DEFAULT_MENU = { enabled: true, title: 'Cart Options', groups: DEFAULT_GROUPS };
const DEFAULT_CART_MENU = { ...DEFAULT_MENU, tabs: {} };

const GROUP_KEYS = DEFAULT_GROUPS.map((g) => g.key);
const ITEM_KEYS_OF = Object.fromEntries(DEFAULT_GROUPS.map((g) => [g.key, g.items.map((i) => i.key)]));

const clone = (v) => JSON.parse(JSON.stringify(v));
const plain = (v, max) => (typeof v === 'string' ? v.replace(/[<>]/g, '').trim().slice(0, max) : null);

/** One menu (main or a cart's own) -> complete, safe menu. Unknown keys dropped, missing ones appended. */
function normalizeMenu(raw) {
  const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const groups = [];
  const seenGroups = new Set();
  const build = (def, saved) => {
    const savedItems = Array.isArray(saved?.items) ? saved.items : [];
    const seen = new Set();
    const items = [];
    const take = (it) => {
      const base = def.items.find((d) => d.key === it.key);
      if (!base || seen.has(it.key)) return;
      seen.add(it.key);
      const label = plain(it.label, MAX_LABEL);
      const sub = plain(it.sub, MAX_SUB);
      items.push({
        key: base.key,
        enabled: it.enabled !== false,
        label: label || base.label,
        sub: sub === null ? base.sub : sub, // an empty sub text is allowed (shows nothing)
        icon: ICON_KEYS.includes(it.icon) ? it.icon : base.icon,
      });
    };
    savedItems.forEach((it) => { if (it && typeof it === 'object') take(it); });
    def.items.forEach((d) => { if (!seen.has(d.key)) take(d); });
    const title = def.key === 'bottom' ? '' : (plain(saved?.title, MAX_TITLE) || def.title);
    return { key: def.key, title, items };
  };
  (Array.isArray(src.groups) ? src.groups : []).forEach((g) => {
    const def = g && DEFAULT_GROUPS.find((d) => d.key === g.key);
    if (!def || seenGroups.has(def.key)) return;
    seenGroups.add(def.key);
    groups.push(build(def, g));
  });
  DEFAULT_GROUPS.forEach((def) => { if (!seenGroups.has(def.key)) groups.push(build(def, null)); });
  return { enabled: src.enabled !== false, title: plain(src.title, MAX_TITLE) || DEFAULT_MENU.title, groups };
}

function normalizeCartMenu(saved) {
  const src = saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
  const tabs = {};
  TABS.forEach((t) => { if (src.tabs && src.tabs[t] && typeof src.tabs[t] === 'object') tabs[t] = normalizeMenu(src.tabs[t]); });
  return { ...normalizeMenu(src), tabs };
}

module.exports = {
  TABS,
  ICON_KEYS,
  GROUP_KEYS,
  ITEM_KEYS_OF,
  MAX_TITLE,
  MAX_LABEL,
  MAX_SUB,
  DEFAULT_CART_MENU,
  normalizeMenu,
  normalizeCartMenu,
  cloneDefaultMenu: () => clone(DEFAULT_MENU),
};
