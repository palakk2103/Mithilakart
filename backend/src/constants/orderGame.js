/**
 * The snake game on the "order placed" and "Track Order" pages.
 *
 * `orderGame` platform setting: { <marketplaceTab>: true|false } — which storefront sections show it.
 * Until the admin saves their own choice it is on for the quick-delivery sections only.
 */
const { MARKETPLACE_TAB_VALUES } = require('./marketplace');

const DEFAULT_ORDER_GAME = { mithilakart: false, mithilak: false, quick_shop: true, groceries_fresh: true };

/** Saved setting -> one true/false for every section. */
function normalizeOrderGame(saved) {
  const src = saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
  return Object.fromEntries(MARKETPLACE_TAB_VALUES.map((tab) => [
    tab,
    typeof src[tab] === 'boolean' ? src[tab] : DEFAULT_ORDER_GAME[tab] === true,
  ]));
}

module.exports = { DEFAULT_ORDER_GAME, normalizeOrderGame };
