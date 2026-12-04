/**
 * Small pieces of cart state that must survive a refresh or a trip to another page:
 *  - which other carts are merged into each tab's cart (and the Quick/Fresh switch)
 *  - the coupon applied to each tab's cart
 * Merge state is only a view over the real per-tab carts; the carts themselves live on the server.
 */
const MERGE_KEY = 'mk_cart_merge_v1';
const COUPON_KEY = 'mk_cart_coupon_v1';

const readObject = (storage, key) => {
  try {
    const parsed = JSON.parse(storage.getItem(key) || '{}');
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch { return {}; }
};

const writeObject = (storage, key, value) => {
  try {
    if (Object.keys(value).length) storage.setItem(key, JSON.stringify(value));
    else storage.removeItem(key);
  } catch { /* storage may be unavailable */ }
};

/** Other carts merged into `tab`'s cart. */
export const readMerge = (tab) => {
  const entry = readObject(localStorage, MERGE_KEY)[tab];
  return {
    tabs: Array.isArray(entry?.tabs) ? entry.tabs.filter((t) => typeof t === 'string' && t !== tab) : [],
    allowStandard: entry?.allowStandard !== false,
  };
};

export const writeMerge = (tab, tabs, allowStandard = true) => {
  const all = readObject(localStorage, MERGE_KEY);
  if (tabs?.length) all[tab] = { tabs, allowStandard };
  else delete all[tab];
  writeObject(localStorage, MERGE_KEY, all);
};

/** Coupon code applied to `tab`'s cart ('' when none). */
export const readCoupon = (tab) => {
  const code = readObject(sessionStorage, COUPON_KEY)[tab];
  return typeof code === 'string' ? code : '';
};

export const writeCoupon = (tab, code) => {
  const all = readObject(sessionStorage, COUPON_KEY);
  if (code) all[tab] = code;
  else delete all[tab];
  writeObject(sessionStorage, COUPON_KEY, all);
};
