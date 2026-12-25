const { BaseService } = require('../../core/BaseService');
const { AppError } = require('../../utils/AppError');
const { logger } = require('../../utils/logger');
const { LISTING_STATUS } = require('../../constants/marketplace');

/**
 * "Price Drop Alerts". A price can change in many places (seller edit, admin edit, listing
 * approval), so instead of hooking each one this compares the price a shopper can buy at now
 * with the price stored on their subscription.
 */
class PriceAlertService extends BaseService {
  constructor({ userModel, productRepository, marketplaceListingRepository, notificationService }) {
    super();
    this.userModel = userModel;
    this.productRepository = productRepository;
    this.marketplaceListingRepository = marketplaceListingRepository;
    this.notificationService = notificationService;
    this.timer = null;
    this.running = false;
  }

  _requireCustomer(userId) {
    if (!userId) throw AppError.unauthorized();
  }

  /**
   * What the shopper pays for this product in `marketplaceTab` (cheapest tab when not given).
   * Null when it cannot be bought there right now.
   */
  _currentPrice(product, listings, marketplaceTab) {
    const own = listings.filter((l) => String(l.productId) === String(product._id));
    if (!own.length) return Number(product.price) || null;
    const live = own.filter((l) => l.listingStatus === LISTING_STATUS.APPROVED && l.isVisible
      && (!marketplaceTab || l.marketplaceTab === marketplaceTab));
    return live.length ? Math.min(...live.map((l) => Number(l.price))) : null;
  }

  async list(userId) {
    this._requireCustomer(userId);
    const user = await this.userModel.findById(userId).select('priceDropAlerts').lean();
    return {
      alerts: (user?.priceDropAlerts || []).map((a) => ({
        productId: String(a.productId),
        subscribedPrice: Number(a.subscribedPrice || 0),
        createdAt: a.createdAt,
      })),
    };
  }

  async subscribe(userId, productId, marketplaceTab = null) {
    this._requireCustomer(userId);
    const product = await this.productRepository.findPublicById(productId);
    if (!product) throw AppError.notFound('Product not found');

    const listings = await this.marketplaceListingRepository.find({ productId: product._id, deletedAt: null });
    // A tab the product is not sold in would never match, so follow the cheapest one instead.
    const tab = listings.some((l) => l.marketplaceTab === marketplaceTab) ? marketplaceTab : null;
    const price = this._currentPrice(product, listings, tab) || Number(product.price) || 0;

    await this.userModel.updateOne(
      { _id: userId, 'priceDropAlerts.productId': { $ne: product._id } },
      { $push: { priceDropAlerts: { productId: product._id, subscribedPrice: price, marketplaceTab: tab, createdAt: new Date() } } }
    );
    return { subscribed: true, productId: String(product._id), subscribedPrice: price };
  }

  async unsubscribe(userId, productId) {
    this._requireCustomer(userId);
    await this.userModel.updateOne({ _id: userId }, { $pull: { priceDropAlerts: { productId } } });
    return { subscribed: false, productId: String(productId) };
  }

  /** Sends one alert for every new lower price. Returns how many were sent. */
  async processDrops() {
    if (this.running) return 0;
    this.running = true;
    let sent = 0;
    try {
      const watched = await this.userModel.aggregate([
        { $match: { deletedAt: null, 'priceDropAlerts.0': { $exists: true } } },
        { $unwind: '$priceDropAlerts' },
        { $group: { _id: { productId: '$priceDropAlerts.productId', tab: '$priceDropAlerts.marketplaceTab' } } },
      ]);
      if (!watched.length) return 0;

      const ids = watched.map((row) => row._id.productId);
      const products = await this.productRepository.findPublic({ _id: { $in: ids } });
      const listings = await this.marketplaceListingRepository.find({ productId: { $in: ids }, deletedAt: null });
      const productById = new Map(products.map((p) => [String(p._id), p]));

      for (const { _id: key } of watched) {
        const product = productById.get(String(key.productId));
        // Sold out: wait, and tell them once it can be bought at the lower price.
        if (!product || this.productRepository.getAvailableStock(product) <= 0) continue;
        const price = this._currentPrice(product, listings, key.tab || null);
        if (!price) continue;
        sent += await this._applyPrice(product, key.tab || null, price);
      }
      return sent;
    } finally {
      this.running = false;
    }
  }

  async _applyPrice(product, tab, price) {
    const watching = (subscribedPrice) => ({ productId: product._id, marketplaceTab: tab, subscribedPrice });

    // The price went up: a later fall from this new level counts as a drop again.
    await this.userModel.updateMany(
      { priceDropAlerts: { $elemMatch: watching({ $lt: price }) } },
      { $set: { 'priceDropAlerts.$.subscribedPrice': price } }
    );

    const users = await this.userModel
      .find({ deletedAt: null, priceDropAlerts: { $elemMatch: watching({ $gt: price }) } })
      .select('priceDropAlerts')
      .lean();

    let sent = 0;
    for (const user of users) {
      const alert = user.priceDropAlerts.find((a) => String(a.productId) === String(product._id));
      const oldPrice = Number(alert.subscribedPrice);
      // Claim first, so two server instances never send the same alert.
      const claim = await this.userModel.updateOne(
        { _id: user._id, priceDropAlerts: { $elemMatch: watching({ $gt: price }) } },
        { $set: { 'priceDropAlerts.$.subscribedPrice': price } }
      );
      if (!claim.modifiedCount) continue;
      try {
        await this.notificationService.notifyPriceDrop({
          userId: user._id, productId: product._id, title: product.title, oldPrice, newPrice: price,
        });
        sent += 1;
      } catch (error) {
        logger.warn({ err: error }, 'Price drop notification failed — will retry');
        await this.userModel.updateOne(
          { _id: user._id, 'priceDropAlerts.productId': product._id },
          { $set: { 'priceDropAlerts.$.subscribedPrice': oldPrice } }
        );
      }
    }
    return sent;
  }

  start(intervalMs = 60 * 1000) {
    if (this.timer) return;
    const run = () => this.processDrops().catch((err) => logger.error({ err }, 'Price drop check failed'));
    run();
    this.timer = setInterval(run, intervalMs);
    this.timer.unref?.();
  }

  stop() {
    clearInterval(this.timer);
    this.timer = null;
  }
}

module.exports = { PriceAlertService };
