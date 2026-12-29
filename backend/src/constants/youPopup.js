/**
 * "You" bottom-nav popup — registry of the pages a menu button may open.
 *
 * IDs and routes are fixed here (server-side allow-list): admins choose which
 * buttons to show, their label and order, and can never supply a URL. The first
 * four are always in the menu (they can be hidden); the rest are added from the
 * admin panel. To offer a new destination, add one entry pointing at an existing
 * customer route.
 */
const YOU_POPUP_SETTING_KEY = 'youPopupConfig';
const YOU_POPUP_LABEL_MAX = 24;
// Two rows of buttons on a phone. More than this would push the sheet half way up the screen.
const YOU_POPUP_MAX_ITEMS = 8;

const YOU_POPUP_ITEMS = Object.freeze([
  { id: 'orders', label: 'Orders', route: '/profile/orders' },
  { id: 'buy_again', label: 'Buy Again', route: '/buy-again' },
  { id: 'account', label: 'Account', route: '/profile' },
  { id: 'wishlist', label: 'Wishlist', route: '/wishlist' },
]);

const YOU_POPUP_EXTRA_ITEMS = Object.freeze([
  { id: 'saved_later', label: 'Saved for Later', route: '/profile/saved-for-later' },
  { id: 'coupons', label: 'Coupons', route: '/profile/coupons' },
  { id: 'wallet', label: 'Wallet', route: '/wallet' },
  { id: 'notifications', label: 'Notifications', route: '/notifications' },
  { id: 'help', label: 'Help Center', route: '/profile/help-center' },
  { id: 'addresses', label: 'Addresses', route: '/profile/addresses' },
  { id: 'offers', label: 'Offers', route: '/all-offers' },
  { id: 'cart', label: 'Cart', route: '/cart' },
  { id: 'categories', label: 'Categories', route: '/categories' },
  { id: 'reviews', label: 'My Reviews', route: '/profile/reviews' },
  { id: 'edit_profile', label: 'Edit Profile', route: '/profile/edit' },
]);

const defaultYouPopupItems = () =>
  YOU_POPUP_ITEMS.map((i, idx) => ({ id: i.id, label: i.label, enabled: true, order: idx + 1 }));

module.exports = {
  YOU_POPUP_SETTING_KEY,
  YOU_POPUP_LABEL_MAX,
  YOU_POPUP_MAX_ITEMS,
  YOU_POPUP_ITEMS,
  YOU_POPUP_EXTRA_ITEMS,
  defaultYouPopupItems,
};
