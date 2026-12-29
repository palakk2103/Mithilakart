/**
 * Wording of the sold-out state (Settings > Sold Out & Notify): the label on a sold-out product, the button to
 * ask for an alert, the button once asked, and the short message shown beside it. An empty box keeps the default.
 */
const DEFAULT_STOCK_ALERT = {
  soldOutText: 'Sold Out',
  buttonText: 'Notify Me',
  alertOnText: 'Alert On!',
  message: 'We will notify once stock is available',
};

// Short on purpose: the labels sit on product pictures and in the bottom bar of a phone.
const STOCK_ALERT_LIMITS = { soldOutText: 20, buttonText: 20, alertOnText: 20, message: 90 };

/** What the storefront gets: the admin's words, the default where a box was left empty or holds something invalid. */
const normalizeStockAlert = (saved) => Object.fromEntries(Object.entries(DEFAULT_STOCK_ALERT).map(([key, fallback]) => {
  const text = typeof saved?.[key] === 'string' ? saved[key].trim() : '';
  return [key, text && text.length <= STOCK_ALERT_LIMITS[key] && !/[<>]/.test(text) ? text : fallback];
}));

module.exports = { DEFAULT_STOCK_ALERT, STOCK_ALERT_LIMITS, normalizeStockAlert };
