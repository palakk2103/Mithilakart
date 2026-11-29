const { BaseService } = require('../../core/BaseService');
const { AppError } = require('../../utils/AppError');
const mongoose = require('mongoose');
const MarketplaceListing = require('../../models/MarketplaceListing');
const { LISTING_STATUS } = require('../../constants/marketplace');

// Which tab's listing a deal is sold from when the product is listed on several.
const DEAL_TAB_ORDER = ['mithilakart', 'quick_shop', 'mithilak', 'groceries_fresh'];

class PromotionService extends BaseService {
  constructor({
    flashSaleRepository,
    flashSaleProductRepository,
    featuredProductRepository,
    productRepository,
    couponRepository,
  }) {
    super();
    this.flashSaleRepository = flashSaleRepository;
    this.flashSaleProductRepository = flashSaleProductRepository;
    this.featuredProductRepository = featuredProductRepository;
    this.productRepository = productRepository;
    this.couponRepository = couponRepository;
  }

  async getDeals() {
    const now = new Date();
    const flashSales = await this.flashSaleRepository.findActive(now);
    const deals = [];
    const saleItems = await Promise.all(flashSales.map((sale) => this.flashSaleProductRepository.findByFlashSale(sale._id)));
    const listingOf = await this._dealListings(saleItems.flat().map((item) => item?.productId?._id || item?.productId));

    for (const [index, sale] of flashSales.entries()) {
      const items = saleItems[index];
      const formattedProducts = (items || []).map((item) => {
        const prod = item.productId || {};
        const mrp = prod.mrp || prod.price || item.salePrice;
        const price = item.salePrice;
        const discount = mrp > price ? `${Math.round(((mrp - price) / mrp) * 100)}% OFF` : null;
        // Deals carry the listing (and its tab) they are sold from, so Add puts the right
        // listing in the right tab's cart and the card's − qty + finds it there.
        const listing = listingOf.get(String(prod._id || prod.id || ''));
        return {
          id: prod._id || prod.id || item._id,
          productId: prod._id || prod.id || item._id,
          listingId: listing ? String(listing._id) : null,
          marketplaceTab: listing ? listing.marketplaceTab : null,
          title: prod.title || prod.name || '',
          name: prod.title || prod.name || '',
          price,
          salePrice: price,
          oldPrice: mrp,
          mrp,
          discount,
          image: prod.images?.[0]?.url || prod.image || '',
          images: prod.images || [],
          rating: prod.rating || 0,
          flashSaleId: sale._id,
          startsAt: sale.startsAt,
          endsAt: sale.endsAt,
          rawProduct: prod,
        };
      });

      deals.push({
        type: 'flash_sale',
        sale,
        products: formattedProducts,
      });
    }

    return deals;
  }

  /** productId -> the visible, approved listing a deal is sold from (tab order above). */
  async _dealListings(productIds) {
    const ids = [...new Set(productIds.filter(Boolean).map(String))].filter((id) => mongoose.Types.ObjectId.isValid(id));
    if (!ids.length) return new Map();
    // A failed lookup must not take the deals down: they then just carry no listing.
    const listings = await MarketplaceListing.find({
      productId: { $in: ids },
      deletedAt: null,
      isVisible: true,
      listingStatus: LISTING_STATUS.APPROVED,
    }, { productId: 1, marketplaceTab: 1, price: 1 }).lean().catch(() => []);
    const rank = (l) => {
      const i = DEAL_TAB_ORDER.indexOf(l.marketplaceTab);
      return i === -1 ? DEAL_TAB_ORDER.length : i;
    };
    const best = new Map();
    listings.forEach((l) => {
      const key = String(l.productId);
      const cur = best.get(key);
      if (!cur || rank(l) < rank(cur) || (rank(l) === rank(cur) && l.price < cur.price)) best.set(key, l);
    });
    return best;
  }

  async getOffers() {
    const [featured, platformCoupons] = await Promise.all([
      this.featuredProductRepository.findActive({ limit: 20 }),
      this.couponRepository.find({
        scope: 'platform',
        isActive: true,
        deletedAt: null,
        $or: [{ expiresAt: null }, { expiresAt: { $gte: new Date() } }],
      }, { limit: 20 }),
    ]);

    const productIds = featured.map((f) => f.productId);
    const products = productIds.length
      ? await this.productRepository.find({ _id: { $in: productIds }, deletedAt: null })
      : [];

    return {
      featuredProducts: products,
      coupons: platformCoupons,
    };
  }

  async getFlashSalePrice(productId) {
    const rows = await this.flashSaleProductRepository.findActiveForProduct(productId);
    if (!rows.length) return null;
    return rows[0].salePrice;
  }

  async createFlashSale(data) {
    return this.flashSaleRepository.create(data);
  }

  async addFlashSaleProduct(flashSaleId, productId, salePrice) {
    const sale = await this.flashSaleRepository.findById(flashSaleId);
    if (!sale) throw AppError.notFound('Flash sale not found');

    const product = await this.productRepository.findPublicById(productId);
    if (!product) throw AppError.notFound('Product not found');

    return this.flashSaleProductRepository.create({ flashSaleId, productId, salePrice });
  }

  async setFeaturedProduct(productId, sortOrder = 0) {
    const product = await this.productRepository.findPublicById(productId);
    if (!product) throw AppError.notFound('Product not found');

    const existing = await this.featuredProductRepository.findOne({ productId, deletedAt: null });
    if (existing) {
      return this.featuredProductRepository.updateById(existing._id, { isActive: true, sortOrder });
    }

    return this.featuredProductRepository.create({ productId, sortOrder, isActive: true });
  }
}

module.exports = { PromotionService };
