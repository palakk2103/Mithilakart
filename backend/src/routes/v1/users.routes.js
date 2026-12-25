const express = require('express');
const Joi = require('joi');
const { validateBody, validateParams, validateQuery } = require('../../middleware/validate');
const { objectIdSchema } = require('../../validators/common.validator');
const { MARKETPLACE_TAB_VALUES } = require('../../constants/marketplace');
const { profileUpdateSchema, addressSchema, paymentMethodSchema } = require('../../validators/user/user.validator');
const User = require('../../models/User');
const Product = require('../../models/Product');
const { ApiResponse } = require('../../utils/ApiResponse');
const { asyncHandler } = require('../../utils/asyncHandler');

const alreadyBoughtQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).max(1000).default(1),
  limit: Joi.number().integer().min(1).max(24).default(12),
});

function createUsersRoutes(controllers, middleware) {
  const router = express.Router();
  const authCustomer = middleware.authenticateCustomer();
  const {
    userProfileController,
    addressController,
    paymentMethodController,
    walletController,
    wishlistController,
    savedForLaterController,
    reviewController,
    qnaController,
    couponController,
    notificationController,
    returnController,
    alreadyBoughtController,
    stockRequestService,
  } = controllers;

  router.get('/me', authCustomer, userProfileController.getMe);
  router.put('/me', authCustomer, validateBody(profileUpdateSchema), userProfileController.updateMe);

  router.get('/me/addresses', authCustomer, addressController.list);
  router.post('/me/addresses', authCustomer, validateBody(addressSchema), addressController.create);
  router.put('/me/addresses/:id', authCustomer, validateParams(Joi.object({ id: objectIdSchema })), validateBody(addressSchema), addressController.update);
  router.delete('/me/addresses/:id', authCustomer, validateParams(Joi.object({ id: objectIdSchema })), addressController.remove);
  router.patch('/me/addresses/:id/default', authCustomer, validateParams(Joi.object({ id: objectIdSchema })), addressController.setDefault);

  router.get('/me/cards', authCustomer, paymentMethodController.list);
  router.post('/me/cards', authCustomer, validateBody(paymentMethodSchema), paymentMethodController.create);
  router.put('/me/cards/:id', authCustomer, validateParams(Joi.object({ id: objectIdSchema })), validateBody(paymentMethodSchema), paymentMethodController.update);
  router.delete('/me/cards/:id', authCustomer, validateParams(Joi.object({ id: objectIdSchema })), paymentMethodController.remove);
  router.patch('/me/cards/:id/default', authCustomer, validateParams(Joi.object({ id: objectIdSchema })), paymentMethodController.setDefault);

  router.get('/me/wallet', authCustomer, walletController.getWallet);
  router.get('/me/wallet/transactions', authCustomer, walletController.listTransactions);

  router.get('/me/returns', authCustomer, returnController.listReturns);

  router.get('/me/wishlist', authCustomer, wishlistController.list);
  router.post('/me/wishlist', authCustomer, validateBody(Joi.object({ productId: objectIdSchema.required(), marketplaceTab: Joi.string().valid(...MARKETPLACE_TAB_VALUES).allow(null, '') })), wishlistController.add);
  router.delete('/me/wishlist/:productId', authCustomer, validateParams(Joi.object({ productId: objectIdSchema })), wishlistController.remove);

  // Saved for later: set aside from one tab's cart (that tab only), with its quantity.
  router.get('/me/saved-for-later', authCustomer, savedForLaterController.list);
  router.post('/me/saved-for-later', authCustomer, validateBody(Joi.object({
    productId: objectIdSchema.required(),
    marketplaceTab: Joi.string().valid(...MARKETPLACE_TAB_VALUES).required(),
    quantity: Joi.number().integer().min(1).max(99).default(1),
  })), savedForLaterController.add);
  router.delete('/me/saved-for-later/:productId', authCustomer, validateParams(Joi.object({ productId: objectIdSchema })), validateQuery(Joi.object({ marketplaceTab: Joi.string().valid(...MARKETPLACE_TAB_VALUES).required() })), savedForLaterController.remove);

  router.get('/me/reviews', authCustomer, reviewController.listMine);
  router.get('/me/questions', authCustomer, qnaController.listMine);
  router.get('/me/coupons', authCustomer, couponController.listMine);
  router.put('/me/notification-preferences', authCustomer, validateBody(Joi.object({
    orderUpdates: Joi.boolean().optional(),
    promotions: Joi.boolean().optional(),
    pushEnabled: Joi.boolean().optional(),
    smsEnabled: Joi.boolean().optional(),
    emailEnabled: Joi.boolean().optional(),
    systemUpdates: Joi.boolean().optional(),
    securityAlerts: Joi.boolean().optional(),
    newsletter: Joi.boolean().optional(),
  })), notificationController.updatePreferences);

  // MithilaKart - You Buy - Already Bought Products (the customer's own purchases only).
  router.get('/me/you-buy/already-bought', authCustomer, validateQuery(alreadyBoughtQuerySchema), alreadyBoughtController.list);

  // "Notify me" on sold-out products.
  router.get('/me/stock-requests', authCustomer, asyncHandler(async (req, res) => (
    ApiResponse.success(res, await stockRequestService.listMine(req.user.id))
  )));
  router.post('/me/stock-requests', authCustomer, validateBody(Joi.object({ productId: objectIdSchema.required() })), asyncHandler(async (req, res) => (
    ApiResponse.success(res, await stockRequestService.request(req.user.id, req.body.productId))
  )));
  router.delete('/me/stock-requests/:productId', authCustomer, validateParams(Joi.object({ productId: objectIdSchema })), asyncHandler(async (req, res) => (
    ApiResponse.success(res, await stockRequestService.cancel(req.user.id, req.params.productId))
  )));

  // Price Drop Alerts (persisted per user; triggers In-App + Push + Email when price decreases).
  router.get('/me/price-alerts', authCustomer, asyncHandler(async (req, res) => {
    const user = await User.findById(req.user.userId).select('priceDropAlerts').lean();
    const alerts = (user?.priceDropAlerts || []).map((a) => ({
      productId: String(a.productId),
      subscribedPrice: Number(a.subscribedPrice || 0),
      createdAt: a.createdAt,
    }));
    return ApiResponse.success(res, { alerts });
  }));

  router.post('/me/price-alerts', authCustomer, validateBody(Joi.object({ productId: objectIdSchema.required() })), asyncHandler(async (req, res) => {
    const { productId } = req.body;
    const product = await Product.findById(productId).select('price').lean();
    const currentPrice = Number(product?.price || 0);
    await User.updateOne(
      { _id: req.user.userId, 'priceDropAlerts.productId': { $ne: productId } },
      { $push: { priceDropAlerts: { productId, subscribedPrice: currentPrice, createdAt: new Date() } } }
    );
    return ApiResponse.success(res, { subscribed: true, productId: String(productId), subscribedPrice: currentPrice });
  }));

  router.delete('/me/price-alerts/:productId', authCustomer, validateParams(Joi.object({ productId: objectIdSchema })), asyncHandler(async (req, res) => {
    const { productId } = req.params;
    await User.updateOne(
      { _id: req.user.userId },
      { $pull: { priceDropAlerts: { productId } } }
    );
    return ApiResponse.success(res, { subscribed: false, productId: String(productId) });
  }));

  return router;
}

module.exports = { createUsersRoutes };
