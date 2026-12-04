const express = require('express');
const Joi = require('joi');
const { validateBody, validateParams, validateQuery } = require('../../middleware/validate');
const { MARKETPLACE_TAB_VALUES } = require('../../constants/marketplace');
const { addCartItemSchema, updateCartItemSchema } = require('../../validators/cart/cart.validator');

// A cart line is addressed by the itemKey the cart returns ("listing:<id>",
// "<productId>:<variantId>") or, from older clients, a bare product/listing id.
// Customised packages use "package:<packageId>:<selectionHash>".
const cartLineIdSchema = Joi.string().trim().pattern(/^((listing:)?[a-f0-9]{24}(:([a-f0-9]{24})?)?|package:[a-f0-9]{24}:[a-f0-9]{12})$/i).required();

function createCartRoutes(cartController, middleware) {
  const router = express.Router();

  const optionalCustomerAuth = middleware.authenticateCustomer({ optional: true });

  router.get('/', optionalCustomerAuth, cartController.getCart);
  router.get('/recommendations', middleware.authenticateCustomer(), validateQuery(Joi.object({
    marketplaceTab: Joi.string().valid(...MARKETPLACE_TAB_VALUES).required(),
    cart: Joi.string().max(2000).allow('').optional(),
    recent: Joi.string().max(2000).allow('').optional(),
  })), cartController.recommendations);
  router.get('/recommendations/:railKey', middleware.authenticateCustomer(),
    validateParams(Joi.object({ railKey: Joi.string().pattern(/^[a-z0-9_-]{1,40}$/i).required() })),
    validateQuery(Joi.object({
      marketplaceTab: Joi.string().valid(...MARKETPLACE_TAB_VALUES).required(),
      sub: Joi.string().pattern(/^[a-z0-9_-]{1,40}$/i).optional(),
      cart: Joi.string().max(2000).allow('').optional(),
      recent: Joi.string().max(2000).allow('').optional(),
    })), cartController.recommendationRail);
  router.post('/items', optionalCustomerAuth, validateBody(addCartItemSchema), cartController.addItem);
  router.patch('/items/:id', optionalCustomerAuth, validateParams(Joi.object({ id: cartLineIdSchema })), validateBody(updateCartItemSchema), cartController.updateItem);
  router.delete('/items/:id', optionalCustomerAuth, validateParams(Joi.object({ id: cartLineIdSchema })), cartController.removeItem);
  router.delete('/', optionalCustomerAuth, cartController.clearCart);

  // Share a cart by short link: only the owner creates / turns off a link; anyone with it can read the list.
  const shareToken = Joi.object({ token: Joi.string().pattern(/^[A-Za-z0-9_-]{8,32}$/).required() });
  router.post('/share', middleware.authenticateCustomer(), validateBody(Joi.object({
    tabs: Joi.array().items(Joi.string().valid(...MARKETPLACE_TAB_VALUES)).max(MARKETPLACE_TAB_VALUES.length).default([]),
  })), cartController.createShare);
  router.get('/shared/:token', validateParams(shareToken), cartController.getShare);
  router.delete('/share/:token', middleware.authenticateCustomer(), validateParams(shareToken), cartController.revokeShare);

  return router;
}

module.exports = {
  createCartRoutes,
};

