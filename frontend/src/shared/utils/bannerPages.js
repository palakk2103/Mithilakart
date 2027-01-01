/**
 * Customer pages an admin can put a banner slider on (Banner Manager > Landing Pages). Home and cart have their own
 * places there and are not listed. `flows`: only those tabs have the page.
 * Keep in step with backend/src/constants/bannerPages.js (a backend unit test compares them).
 */
const PUJA = ['mithilak'];

export const BANNER_PAGES = [
  // Shopping
  { key: 'categories', label: 'All categories page' },
  { key: 'plp', label: 'Product listing page (PLP)' },
  { key: 'pdp', label: 'Product detail page (PDP)' },
  { key: 'search', label: 'Search page' },
  { key: 'section', label: 'Section “View All” pages' },
  { key: 'deals', label: 'Deals page' },
  { key: 'all_offers', label: 'All offers page' },
  { key: 'package', label: 'Customise package page' },
  { key: 'continue_shopping', label: 'Continue shopping page' },
  { key: 'toys', label: 'Toys landing page' },
  { key: 'beauty', label: 'Beauty landing page' },
  // Checkout
  { key: 'checkout', label: 'Checkout (order summary) page' },
  { key: 'payment', label: 'Payment page' },
  { key: 'order_confirmation', label: 'Order placed page' },
  // My account
  { key: 'profile', label: 'Account (profile) page' },
  { key: 'edit_profile', label: 'Edit profile page' },
  { key: 'wishlist', label: 'My Wishlist page' },
  { key: 'saved_for_later', label: 'Saved for Later page' },
  { key: 'buy_again', label: 'Buy Again page' },
  { key: 'orders', label: 'My Orders page' },
  { key: 'order_detail', label: 'Order details / Track order page' },
  { key: 'wallet', label: 'Wallet page' },
  { key: 'coupons', label: 'My Coupons page' },
  { key: 'addresses', label: 'Saved addresses page' },
  { key: 'cards', label: 'Saved cards page' },
  { key: 'notifications', label: 'My Notifications page' },
  { key: 'notification_settings', label: 'Notification settings page' },
  { key: 'reviews', label: 'My Reviews page' },
  { key: 'questions', label: 'Questions & Answers page' },
  { key: 'help_center', label: 'Help Center page' },
  { key: 'menu', label: 'Menu page' },
  // Sign in and information
  { key: 'login', label: 'Login page' },
  { key: 'signup', label: 'Sign up page' },
  { key: 'forgot_password', label: 'Forgot password page' },
  { key: 'terms', label: 'Terms of use page' },
  { key: 'privacy', label: 'Privacy policy page' },
  { key: 'cancellation', label: 'Cancellation & returns page' },
  { key: 'shipping', label: 'Shipping policy page' },
  // Puja and purohit services
  { key: 'puja_services', label: 'Puja services pages', flows: PUJA },
  { key: 'pandits', label: 'Purohit (pandit) pages', flows: PUJA },
  { key: 'puja_book', label: 'Puja booking form page', flows: PUJA },
  { key: 'puja_cart', label: 'Cart: Puja Bookings section', flows: PUJA },
  { key: 'puja_checkout', label: 'Checkout: when puja is booked', flows: PUJA },
  { key: 'puja_bookings', label: 'My puja bookings pages', flows: PUJA },
];
