const { BaseController } = require('../../core/BaseController');
const { ApiResponse } = require('../../utils/ApiResponse');
const { asyncHandler } = require('../../utils/asyncHandler');
const { CART } = require('../../constants/commerce');
const { randomUuid } = require('../../utils/cryptoHelper');
const { AppError } = require('../../utils/AppError');

class CartController extends BaseController {
  constructor(cartService) {
    super(cartService);
    this.bindMethods(['getCart', 'addItem', 'updateItem', 'removeItem', 'clearCart', 'recommendations', 'recommendationRail', 'createShare', 'getShare', 'revokeShare']);
  }

  _resolveCartContext(req, res) {
    const userId = req.user?.id || null;

    let sessionId = req.cookies?.[CART.SESSION_COOKIE_NAME] || null;
    if (!userId && !sessionId) {
      sessionId = randomUuid();
      res.cookie(CART.SESSION_COOKIE_NAME, sessionId, {
        httpOnly: true,
        sameSite: 'lax',
        maxAge: CART.SESSION_COOKIE_MAX_AGE_MS,
      });
    }

    if (!userId && !sessionId) {
      throw AppError.unauthorized('Cart session required');
    }

    return {
      userId,
      sessionId,
    };
  }

  _loginRequiredError() {
    const err = AppError.unauthorized('Please log in to continue');
    err.details = [{ code: 'LOGIN_REQUIRED' }];
    return err;
  }

  /** Tab of the cart being acted on: query string (GET/DELETE) or body (PATCH). */
  _tabOf(req) {
    return {
      marketplaceTab: req.query?.marketplaceTab || req.body?.marketplaceTab || null,
      commerceFlow: req.query?.commerceFlow || req.body?.commerceFlow || null,
    };
  }

  /**
   * Guests have no cart. Reads return an empty one (so the badge shows 0);
   * anything that would change a cart is refused with LOGIN_REQUIRED so the
   * storefront can send the shopper to log in first.
   */
  async _guestGate(req, userId) {
    if (userId) return false;
    return this.service.isLoginRequired();
  }

  setRecommendationService(service) {
    this.recommendationService = service;
  }

  /** CART-1 rails for the cart's tab. `recent` = product ids the app saw opened, newest first. */
  recommendations = asyncHandler(async (req, res) => {
    const split = (v) => String(v || '').split(',').map((s) => s.trim()).filter(Boolean).slice(0, 50);
    const data = await this.recommendationService.getRails({
      userId: req.user.id,
      marketplaceTab: req.query.marketplaceTab,
      cartProductIds: split(req.query.cart),
      recentProductIds: split(req.query.recent),
    });
    return ApiResponse.success(res, data);
  });

  /** One rail in full, for its "View All" page. */
  recommendationRail = asyncHandler(async (req, res) => {
    const split = (v) => String(v || '').split(',').map((s) => s.trim()).filter(Boolean).slice(0, 50);
    const data = await this.recommendationService.getRail({
      userId: req.user.id,
      marketplaceTab: req.query.marketplaceTab,
      railKey: req.params.railKey,
      subKey: req.query.sub || null,
      cartProductIds: split(req.query.cart),
      recentProductIds: split(req.query.recent),
    });
    return ApiResponse.success(res, data);
  });

  getCart = asyncHandler(async (req, res) => {
    if (await this._guestGate(req, req.user?.id || null)) {
      return ApiResponse.success(res, await this.service.getEmptyCart({
        marketplaceTab: req.query.marketplaceTab || null,
        commerceFlow: req.query.commerceFlow || null,
      }));
    }
    const { userId, sessionId } = this._resolveCartContext(req, res);
    // A coupon that stopped working (expired, cart below its minimum…) must not
    // hide the customer's cart: the cart comes back without it, plus the reason.
    const data = await this.service.getCart({
      userId,
      sessionId,
      commerceFlow: req.query.commerceFlow || 'standard',
      marketplaceTab: req.query.marketplaceTab || null,
      couponCode: req.query.couponCode ? String(req.query.couponCode).trim().toUpperCase() : null,
      tipAmount: Number(req.query.tip) || 0,
      lenientCoupon: true,
      clientKey: userId ? null : req.ip,
    });

    return ApiResponse.success(res, data);
  });

  addItem = asyncHandler(async (req, res) => {
    if (await this._guestGate(req, req.user?.id || null)) throw this._loginRequiredError();
    const { userId, sessionId } = this._resolveCartContext(req, res);
    const data = await this.service.addItem({
      userId,
      sessionId,
      commerceFlow: req.body.commerceFlow || 'standard',
      marketplaceTab: req.body.marketplaceTab || null,
      productId: req.body.productId,
      listingId: req.body.listingId || null,
      // A customised package is its id + the ticked items; the service prices it.
      packageId: req.body.packageId || null,
      selectedItemIds: req.body.selectedItemIds || [],
      replaceItemId: req.body.replaceItemId || null,
      variantId: req.body.variantId || null,
      quantity: req.body.quantity,
    });

    return ApiResponse.success(res, data);
  });

  updateItem = asyncHandler(async (req, res) => {
    if (await this._guestGate(req, req.user?.id || null)) throw this._loginRequiredError();
    const { userId, sessionId } = this._resolveCartContext(req, res);
    const data = await this.service.updateItemQuantity({
      userId,
      sessionId,
      itemId: req.params.id,
      quantity: req.body.quantity,
      ...this._tabOf(req),
    });

    return ApiResponse.success(res, data);
  });

  removeItem = asyncHandler(async (req, res) => {
    if (await this._guestGate(req, req.user?.id || null)) throw this._loginRequiredError();
    const { userId, sessionId } = this._resolveCartContext(req, res);
    const data = await this.service.removeItem({
      userId,
      sessionId,
      itemId: req.params.id,
      ...this._tabOf(req),
    });

    return ApiResponse.success(res, data);
  });

  clearCart = asyncHandler(async (req, res) => {
    if (await this._guestGate(req, req.user?.id || null)) throw this._loginRequiredError();
    const { userId, sessionId } = this._resolveCartContext(req, res);
    const data = await this.service.clearCart({ userId, sessionId, ...this._tabOf(req) });
    return ApiResponse.success(res, data);
  });

  /** Short share link for the logged-in customer's cart(s). */
  createShare = asyncHandler(async (req, res) => {
    const data = await this.service.createShare({ userId: req.user?.id || null, tabs: req.body?.tabs || [] });
    return ApiResponse.success(res, data);
  });

  /** Public: open a shared list by its token. */
  getShare = asyncHandler(async (req, res) => {
    const data = await this.service.getShare(req.params.token);
    return ApiResponse.success(res, data);
  });

  /** Owner turns the link off. */
  revokeShare = asyncHandler(async (req, res) => {
    const data = await this.service.revokeShare({ userId: req.user?.id || null, token: req.params.token });
    return ApiResponse.success(res, data);
  });
}

module.exports = {
  CartController,
};

