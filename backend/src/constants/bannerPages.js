/**
 * Customer pages an admin can put a banner slider on (Banner Manager > Landing Pages), stored as
 * placement 'page' + pageKey. Home and cart have placements of their own and are not listed.
 * Keep in step with frontend/src/shared/utils/bannerPages.js (a unit test compares them).
 */
const BANNER_PAGE_KEYS = [
  'categories', 'plp', 'pdp', 'search', 'section', 'deals', 'all_offers', 'package', 'continue_shopping', 'toys', 'beauty',
  'checkout', 'payment', 'order_confirmation',
  'profile', 'edit_profile', 'wishlist', 'saved_for_later', 'buy_again', 'orders', 'order_detail', 'wallet', 'coupons',
  'addresses', 'cards', 'notifications', 'notification_settings', 'reviews', 'questions', 'help_center', 'menu',
  'login', 'signup', 'forgot_password', 'terms', 'privacy', 'cancellation', 'shipping',
  'puja_services', 'pandits', 'puja_book', 'puja_cart', 'puja_checkout', 'puja_bookings',
];

/** Placements that are never part of a tab's home banners. */
const NON_HOME_PLACEMENTS = ['cart', 'tab_top', 'page'];

module.exports = { BANNER_PAGE_KEYS, NON_HOME_PLACEMENTS };
