// One wishlist per account, shown per tab. A product sold in several tabs is listed once under each of them,
// so the number on a tab chip is not the number of saved products. The Wishlist page and the header badge
// both use these helpers so the two numbers always agree.
export const WISHLIST_TAB_KEYS = ['mithilakart', 'quick_shop', 'mithilak', 'groceries_fresh'];

// Tabs a wishlist item can be bought in: every tab it has a listing in, else the one it was saved from.
export const tabsOf = (i) => {
  const tabs = (i.listingsByTab ? Object.keys(i.listingsByTab) : []).filter((t) => WISHLIST_TAB_KEYS.includes(t));
  if (tabs.length) return tabs;
  return i.marketplaceTab && WISHLIST_TAB_KEYS.includes(i.marketplaceTab) ? [i.marketplaceTab] : [];
};

/** Saved products merged with their live listing card (`live`: productId -> card). */
export const mergeWishlistLive = (wishlist, live, status) => (Array.isArray(wishlist) ? wishlist : []).map((w) => {
  const id = String(w.productId || w.id);
  return live[id] ? { ...live[id], image: live[id].image || w.image } : { ...w, productId: id, unavailable: status === 'ready' };
});

/** One entry per (product, tab it is sold in), in tab order. */
export const wishlistEntries = (items) => items
  .flatMap((i) => {
    const tabs = tabsOf(i);
    if (!tabs.length) return [i];
    return tabs.map((t) => (i.listingsByTab?.[t] ? { ...i, ...i.listingsByTab[t], marketplaceTab: t } : { ...i, marketplaceTab: t }));
  })
  .sort((a, b) => WISHLIST_TAB_KEYS.indexOf(a.marketplaceTab) - WISHLIST_TAB_KEYS.indexOf(b.marketplaceTab));

/** The number the tab's chip shows on the Wishlist page. */
export const wishlistCountForTab = (wishlist, live, tab) => (
  wishlistEntries(mergeWishlistLive(wishlist, live, 'ready')).filter((e) => e.marketplaceTab === tab).length
);
