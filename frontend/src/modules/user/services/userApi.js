import customerApi from '../../../shared/api/client';

export const getProfile = () => customerApi.get('/users/me');

export const updateProfile = (data) => customerApi.put('/users/me', data);

export const getAddresses = () => customerApi.get('/users/me/addresses');

export const createAddress = (data) => customerApi.post('/users/me/addresses', data);

export const updateAddress = (id, data) => customerApi.put(`/users/me/addresses/${id}`, data);

export const deleteAddress = (id) => customerApi.delete(`/users/me/addresses/${id}`);

export const setDefaultAddress = (id) => customerApi.patch(`/users/me/addresses/${id}/default`);

export const getSavedCards = () => customerApi.get('/users/me/cards');

export const createCard = (data) => customerApi.post('/users/me/cards', data);

export const updateCard = (id, data) => customerApi.put(`/users/me/cards/${id}`, data);

export const deleteCard = (id) => customerApi.delete(`/users/me/cards/${id}`);

export const setDefaultCard = (id) => customerApi.patch(`/users/me/cards/${id}/default`);

export const getWallet = () => customerApi.get('/users/me/wallet');

export const getWalletTransactions = (params) =>
  customerApi.get('/users/me/wallet/transactions', { params });

export const getMyReturns = (params) => customerApi.get('/users/me/returns', { params });

export const getWishlist = () => customerApi.get('/users/me/wishlist', { params: { limit: 200 } });

/** marketplaceTab: the tab the shopper saved it from, so the wishlist files it under that tab. */
export const addToWishlist = (productId, marketplaceTab) =>
  customerApi.post('/users/me/wishlist', { productId, ...(marketplaceTab ? { marketplaceTab } : {}) });

export const removeFromWishlist = (productId) =>
  customerApi.delete(`/users/me/wishlist/${productId}`);

/** Saved for later: set aside from ONE tab's cart. Each entry belongs to that tab only and keeps its quantity. */
export const getSavedForLater = () => customerApi.get('/users/me/saved-for-later');

export const saveForLater = (productId, marketplaceTab, quantity = 1) =>
  customerApi.post('/users/me/saved-for-later', { productId, marketplaceTab, quantity });

export const removeSavedForLater = (productId, marketplaceTab) =>
  customerApi.delete(`/users/me/saved-for-later/${productId}`, { params: { marketplaceTab } });

export const getMyReviews = (params) => customerApi.get('/users/me/reviews', { params });

export const getMyQuestions = (params) => customerApi.get('/users/me/questions', { params });

export const getMyCoupons = () => customerApi.get('/users/me/coupons');

export const updateNotificationPreferences = (data) =>
  customerApi.put('/users/me/notification-preferences', data);

export const search = (params) => customerApi.get('/search', { params });

export const getDeals = (params) => customerApi.get('/deals', { params });

export const getOffers = (params) => customerApi.get('/offers', { params });

export const getNotifications = (params) =>
  customerApi.get('/notifications', { params });

export const createSupportTicket = (data) => customerApi.post('/support/tickets', data);

export const getSupportTickets = (params) => customerApi.get('/support/tickets', { params });

export const getAlreadyBought = (params = {}) =>
  customerApi.get('/users/me/you-buy/already-bought', { params });

// "Notify me" on sold-out products
export const getStockRequests = () => customerApi.get('/users/me/stock-requests');

export const addStockRequest = (productId) =>
  customerApi.post('/users/me/stock-requests', { productId });

export const removeStockRequest = (productId) =>
  customerApi.delete(`/users/me/stock-requests/${productId}`);


export const markAllNotificationsRead = () => customerApi.patch('/notifications/read-all');

export const getPriceAlerts = () => customerApi.get('/users/me/price-alerts');

export const subscribePriceAlert = (productId, marketplaceTab) =>
  customerApi.post('/users/me/price-alerts', { productId, marketplaceTab: marketplaceTab || null });

export const unsubscribePriceAlert = (productId) =>
  customerApi.delete(`/users/me/price-alerts/${productId}`);
