/**
 * Shop hours lock (admin: Settings > Shop hours). When a section (tab) is outside its hours, its BROWSE
 * pages show the "Closed for the day" screen instead of the products. Everything else stays reachable:
 * the tab switcher, cart, orders and profile, product pages (their buttons are disabled), checkout (the
 * server refuses closed orders anyway).
 */

export const FLOW_TO_SHOP_TAB = {
  mithilakart: 'mithilakart',
  mithilak: 'mithilak',
  quickshop: 'quick_shop',
  freshgrocery: 'groceries_fresh',
};

/** '?flow=quick_shop' / 'freshgrocery' / 'standard' ... -> store flow. */
export const normalizeFlow = (value) => {
  switch (String(value || '').toLowerCase()) {
    case 'mithilak': return 'mithilak';
    case 'quickshop': case 'quick_shop': return 'quickshop';
    case 'freshgrocery': case 'fresh_grocery': case 'groceries_fresh': return 'freshgrocery';
    case 'mithilakart': case 'standard': return 'mithilakart';
    default: return null;
  }
};

// Pages whose section is in the URL itself.
const HOME_PATHS = ['/', '/home'];
const startsWithSeg = (path, base) => path === base || path.startsWith(`${base}/`);

/**
 * Which section a browse page belongs to: 'quickshop' | 'freshgrocery' | 'mithilak' | 'mithilakart',
 * or null when the page is not a browse page (cart, checkout, profile, orders, product page, search, ...).
 * Search is not listed on purpose: it has its own section chips and locks only the closed chip's results.
 */
export const browseFlowForPath = ({ pathname = '', search = '', state = null, activeFlow = 'mithilakart' }) => {
  const path = pathname.replace(/^\/vendor(?=\/)/, '').replace(/\/+$/, '') || '/';

  if (startsWithSeg(path, '/quick-shop')) return 'quickshop';
  if (startsWithSeg(path, '/fresh-grocery')) return 'freshgrocery';
  if (path === '/mithilak' || path === '/mithilak/c' || path.startsWith('/mithilak/c/') || path === '/mithilak/category') return 'mithilak';
  if (HOME_PATHS.includes(path) || path.startsWith('/c/') || path === '/beauty' || path === '/toys') return 'mithilakart';

  if (path === '/categories') {
    const params = new URLSearchParams(search);
    return normalizeFlow(params.get('flow') || params.get('tab') || state?.flow) || activeFlow || 'mithilakart';
  }
  // Shared listing pages follow the section the shopper is in.
  if (path === '/category-products' || path === '/deals' || path === '/all-offers' || path === '/products' || path.startsWith('/section/')) {
    return activeFlow || 'mithilakart';
  }
  return null;
};

/** The section's shop-hours tab key when this page must show the closed screen, else null. */
export const closedBrowseTab = ({ pathname, search, state, activeFlow, shopStatus }) => {
  const flow = browseFlowForPath({ pathname, search, state, activeFlow });
  const tab = flow ? FLOW_TO_SHOP_TAB[flow] : null;
  return tab && shopStatus?.[tab]?.open === false ? tab : null;
};
