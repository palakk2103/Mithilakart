import customerApi from '../../../shared/api/client';

// Every cart call names the shopping tab it acts on. Each tab has its own
// cart on the server, so the tab is part of the address of the cart.
// Several parts of a screen ask for the same cart at once; they share one request.
const inflight = new Map();
export const getCart = (marketplaceTab, couponCode, tip) => {
  const params = (marketplaceTab || couponCode || tip)
    ? { ...(marketplaceTab ? { marketplaceTab } : {}), ...(couponCode ? { couponCode } : {}), ...(tip > 0 ? { tip } : {}) }
    : undefined;
  const key = JSON.stringify(params || {});
  if (inflight.has(key)) return inflight.get(key);
  const req = customerApi.get('/cart', { params }).finally(() => inflight.delete(key));
  inflight.set(key, req);
  return req;
};

/** CART-1 rails: recommendations for the tab's cart. */
export const getCartRecommendations = (marketplaceTab, { cart = [], recent = [] } = {}) =>
  customerApi.get('/cart/recommendations', {
    params: { marketplaceTab, ...(cart.length ? { cart: cart.join(',') } : {}), ...(recent.length ? { recent: recent.join(',') } : {}) },
  });

/** One rail in full ("View All"); `sub` picks one of its tabs. */
export const getCartRecommendationRail = (railKey, marketplaceTab, { sub, cart = [], recent = [] } = {}) =>
  customerApi.get(`/cart/recommendations/${railKey}`, {
    params: { marketplaceTab, ...(sub ? { sub } : {}), ...(cart.length ? { cart: cart.join(',') } : {}), ...(recent.length ? { recent: recent.join(',') } : {}) },
  });

/** CART-3: coupons with Apply / Locked state for this cart value. */
export const getCouponOffers = (subtotal) => customerApi.get('/coupons/offers', { params: { subtotal } });

/** CART-1: admin banners for the cart carousel. */
export const getCartBanners = (commerceFlow) => customerApi.get('/storefront/banners', { params: { commerceFlow, placement: 'cart' } });

export const addCartItem = (data) => customerApi.post('/cart/items', data);

export const updateCartItem = (itemId, data) =>
  customerApi.patch(`/cart/items/${itemId}`, data);

export const removeCartItem = (itemId, marketplaceTab) =>
  customerApi.delete(`/cart/items/${itemId}`, { params: marketplaceTab ? { marketplaceTab } : undefined });

export const clearCart = (marketplaceTab) =>
  customerApi.delete('/cart', { params: marketplaceTab ? { marketplaceTab } : undefined });

/** Short share link: the server stores the list and hands back a token (never a giant URL). */
export const createCartShare = (tabs = []) => customerApi.post('/cart/share', { tabs });
export const getSharedCart = (token) => customerApi.get(`/cart/shared/${encodeURIComponent(token)}`);
export const revokeCartShare = (token) => customerApi.delete(`/cart/share/${encodeURIComponent(token)}`);
