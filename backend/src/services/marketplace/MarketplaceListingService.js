const { BaseService } = require('../../core/BaseService');
const { AppError } = require('../../utils/AppError');
const { PRODUCT_STATUS } = require('../../constants/catalog');
const {
  LISTING_STATUS,
} = require('../../constants/marketplace');
const {
  normalizeMarketplaceTab,
  resolveTabFromQuery,
  deliveryLabelForListing,
  toLegacyCommerceFlow,
  categoryTabs: tabsOf,
} = require('../../utils/marketplaceTab');
const { parsePagination, buildPaginationMeta } = require('../../utils/pagination');
const { eventBus } = require('../../events/EventBus');
const { findRankedMatches } = require('../../utils/searchMatch');
const { parseListingQuery, quickDeliveryCondition, resolveProductIds, runStockedListingQuery } = require('../../utils/listingQuery');

class MarketplaceListingService extends BaseService {
  constructor({
    marketplaceListingRepository,
    marketplaceEngineService,
    productRepository,
    categoryRepository,
    sellerRepository,
  }) {
    super();
    this.marketplaceListingRepository = marketplaceListingRepository;
    this.marketplaceEngineService = marketplaceEngineService;
    this.productRepository = productRepository;
    this.categoryRepository = categoryRepository;
    this.sellerRepository = sellerRepository;
  }

  _serializeListing(listing, product = null) {
    const obj = listing?.toObject ? listing.toObject() : listing;
    return {
      listingId: String(obj._id),
      id: String(obj._id),
      productId: String(obj.productId),
      sellerId: String(obj.sellerId),
      marketplaceTab: obj.marketplaceTab,
      price: obj.price,
      mrp: obj.mrp,
      maxOrderQuantity: obj.maxOrderQuantity,
      listingStatus: obj.listingStatus,
      isVisible: obj.isVisible,
      deliveryType: obj.deliveryType,
      deliveryPromiseMinutes: obj.deliveryPromiseMinutes,
      deliveryLabel: deliveryLabelForListing(obj),
      promotionTags: obj.promotionTags || [],
      publishedAt: obj.publishedAt,
      approvedAt: obj.approvedAt,
      product: product ? this._serializeProductEmbed(product) : undefined,
    };
  }

  _serializeProductEmbed(product) {
    const p = product?.toObject ? product.toObject() : product;
    return {
      id: String(p._id),
      title: p.title,
      brand: p.brand,
      images: p.images || [],
      categoryId: p.categoryId ? String(p.categoryId) : null,
      rating: p.rating,
      reviewCount: p.reviewCount,
      stock: p.stock,
      availableStock: Math.max(0, (p.stock || 0) - (p.reservedStock || 0)),
      sku: p.sku,
    };
  }

  async _loadMasterProduct(productId, sellerId = null) {
    const filter = { _id: productId, deletedAt: null };
    if (sellerId) filter.sellerId = sellerId;
    const product = await this.productRepository.findOne(filter);
    if (!product) throw AppError.notFound('Product not found');
    return product;
  }

  async _assertCategoryVisibleOnTab(categoryId, tab) {
    const category = await this.categoryRepository.findById(categoryId);
    if (!category || category.deletedAt) throw AppError.notFound('Category not found');

    // Same rule as CategoryService.effectiveTabsMap: own tabs ∩ parent's,
    // inheriting the parent's tabs when they don't overlap.
    const chain = [category];
    let cursor = category;
    while (cursor.parentId && chain.length < 10) {
      const parent = await this.categoryRepository.findById(cursor.parentId);
      if (!parent || parent.deletedAt) break;
      chain.unshift(parent);
      cursor = parent;
    }
    let tabs = null;
    for (const node of chain) {
      const own = tabsOf(node);
      if (tabs === null) {
        tabs = own;
      } else {
        const overlap = own.filter((t) => tabs.includes(t));
        tabs = overlap.length ? overlap : tabs;
      }
    }

    const normalized = normalizeMarketplaceTab(tab);
    if (!tabs || !tabs.includes(normalized)) {
      throw AppError.validation('Product category is not visible on selected marketplace tab');
    }
  }

  async createListing(sellerId, productId, data) {
    const tab = await this.marketplaceEngineService.assertTabActive(data.marketplaceTab);
    const seller = await this.sellerRepository.findById(sellerId);
    this.marketplaceEngineService.assertSellerEligibleForTab(seller, tab);

    const product = await this._loadMasterProduct(productId, sellerId);
    const masterStatus = product.masterStatus || product.status;
    if (masterStatus !== PRODUCT_STATUS.APPROVED && masterStatus !== PRODUCT_STATUS.PENDING) {
      throw AppError.conflict('Master product must be approved or pending before creating listings', [
        { code: 'MASTER_PRODUCT_NOT_APPROVED' },
      ]);
    }

    await this._assertCategoryVisibleOnTab(product.categoryId, tab);

    const existing = await this.marketplaceListingRepository.findByProductAndTab(productId, tab);
    if (existing) {
      throw AppError.conflict('Listing already exists for this product on selected tab');
    }

    const delivery = this.marketplaceEngineService.validateListingCommercialFields(tab, data);
    const isApprovedProduct = product.status === PRODUCT_STATUS.APPROVED;

    const listing = await this.marketplaceListingRepository.create({
      productId,
      sellerId,
      marketplaceTab: tab,
      price: data.price,
      mrp: data.mrp,
      maxOrderQuantity: data.maxOrderQuantity || null,
      listingStatus: isApprovedProduct ? LISTING_STATUS.APPROVED : LISTING_STATUS.DRAFT,
      isVisible: isApprovedProduct,
      publishedAt: isApprovedProduct ? new Date() : null,
      approvedAt: isApprovedProduct ? new Date() : null,
      deliveryType: delivery.deliveryType,
      deliveryPromiseMinutes: delivery.deliveryPromiseMinutes,
      promotionTags: data.promotionTags || [],
      sortBoost: data.sortBoost || 0,
    });

    eventBus.publish('listing.created', { listingId: listing._id, productId, sellerId, tab });
    return this._serializeListing(listing, product);
  }

  async updateListing(sellerId, listingId, data) {
    const listing = await this.marketplaceListingRepository.findOne({
      _id: listingId,
      sellerId,
      deletedAt: null,
    });
    if (!listing) throw AppError.notFound('Listing not found');

    const delivery = this.marketplaceEngineService.validateListingCommercialFields(
      listing.marketplaceTab,
      {
        price: data.price ?? listing.price,
        mrp: data.mrp ?? listing.mrp,
        deliveryPromiseMinutes: data.deliveryPromiseMinutes ?? listing.deliveryPromiseMinutes,
      }
    );

    const updated = await this.marketplaceListingRepository.updateById(listingId, {
      price: data.price ?? listing.price,
      mrp: data.mrp ?? listing.mrp,
      maxOrderQuantity: data.maxOrderQuantity ?? listing.maxOrderQuantity,
      deliveryType: delivery.deliveryType,
      deliveryPromiseMinutes: delivery.deliveryPromiseMinutes,
      promotionTags: data.promotionTags ?? listing.promotionTags,
      sortBoost: data.sortBoost ?? listing.sortBoost,
      listingStatus: LISTING_STATUS.PENDING,
      isVisible: false,
    });

    return this._serializeListing(updated);
  }

  async publishListing(sellerId, listingId) {
    const listing = await this.marketplaceListingRepository.findOne({
      _id: listingId,
      sellerId,
      deletedAt: null,
    });
    if (!listing) throw AppError.notFound('Listing not found');

    const product = await this._loadMasterProduct(listing.productId, sellerId);
    const masterStatus = product.masterStatus || product.status;
    if (masterStatus !== PRODUCT_STATUS.APPROVED) {
      throw AppError.conflict('Master product must be approved', [{ code: 'MASTER_PRODUCT_NOT_APPROVED' }]);
    }

    const updated = await this.marketplaceListingRepository.updateById(listingId, {
      listingStatus: LISTING_STATUS.PENDING,
      isVisible: false,
      publishedAt: new Date(),
    });

    eventBus.publish('listing.submitted', { listingId, sellerId });
    return this._serializeListing(updated, product);
  }

  async unpublishListing(sellerId, listingId) {
    const listing = await this.marketplaceListingRepository.findOne({
      _id: listingId,
      sellerId,
      deletedAt: null,
    });
    if (!listing) throw AppError.notFound('Listing not found');

    const updated = await this.marketplaceListingRepository.updateById(listingId, {
      isVisible: false,
    });
    return this._serializeListing(updated);
  }

  async deleteListing(sellerId, listingId) {
    const listing = await this.marketplaceListingRepository.findOne({
      _id: listingId,
      sellerId,
      deletedAt: null,
    });
    if (!listing) throw AppError.notFound('Listing not found');

    await this.marketplaceListingRepository.updateById(listingId, { deletedAt: new Date(), isVisible: false });
    return { deleted: true };
  }

  async listForSeller(sellerId, query = {}) {
    const pagination = parsePagination(query);
    const filter = {};
    if (query.marketplaceTab) filter.marketplaceTab = normalizeMarketplaceTab(query.marketplaceTab);
    if (query.listingStatus) filter.listingStatus = query.listingStatus;

    const [items, total] = await Promise.all([
      this.marketplaceListingRepository.findBySeller(sellerId, filter, {
        sort: { updatedAt: -1 },
        skip: pagination.skip,
        limit: pagination.limit,
      }),
      this.marketplaceListingRepository.countBySeller(sellerId, filter),
    ]);

    return {
      items: items.map((item) => this._serializeListing(item)),
      meta: buildPaginationMeta(pagination.page, pagination.limit, total),
    };
  }

  async getListingForSeller(sellerId, listingId) {
    const listing = await this.marketplaceListingRepository.findOne({
      _id: listingId,
      sellerId,
      deletedAt: null,
    });
    if (!listing) throw AppError.notFound('Listing not found');
    const product = await this.productRepository.findById(listing.productId);
    return this._serializeListing(listing, product);
  }

  async listByProduct(productId, sellerId = null) {
    const filter = { productId, deletedAt: null };
    if (sellerId) filter.sellerId = sellerId;
    const listings = await this.marketplaceListingRepository.find(filter, { sort: { marketplaceTab: 1 } });
    return listings.map((l) => this._serializeListing(l));
  }

  async _getCategorySubtreeIds(categoryId) {
    if (!categoryId || !this.categoryRepository) return [categoryId];
    try {
      return await this.categoryRepository.findSubtreeIds(categoryId);
    } catch {
      return [categoryId];
    }
  }

  async listPublicForTab(query = {}) {
    const tab = resolveTabFromQuery(query);
    if (!tab) throw AppError.validation('marketplaceTab is required');

    await this.marketplaceEngineService.assertTabActive(tab);

    const pagination = parsePagination(query);
    const parsed = parseListingQuery(query);
    const empty = () => ({ items: [], meta: buildPaginationMeta(pagination.page, pagination.limit, 0) });

    // Product-level scope (category subtree, text search, rating, stock) is
    // resolved to ids first so the listing query can sort/paginate/count in the DB.
    let restrictIds = null;
    let relevance = null;
    const searchTerm = query.q || query.search;
    if (searchTerm) {
      const matches = await findRankedMatches({
        productRepository: this.productRepository,
        categoryRepository: this.categoryRepository,
        term: searchTerm,
      });
      restrictIds = matches.map((m) => m._id);
      if (!restrictIds.length) return empty();
      relevance = new Map(matches.map((m) => [String(m._id), m.score]));
    }
    const categoryIds = query.categoryId ? await this._getCategorySubtreeIds(query.categoryId) : null;
    const productIds = await resolveProductIds(this.productRepository, {
      categoryIds,
      minRating: parsed.minRating,
      productType: parsed.productType,
      restrictIds,
    });
    if (!productIds.inStock.length && !productIds.soldOut.length) return empty();

    const filter = { marketplaceTab: tab };
    if (parsed.price) filter.price = parsed.price;
    if (parsed.discountOnly) filter.$expr = { $gt: ['$mrp', '$price'] };
    if (parsed.quickDelivery) Object.assign(filter, quickDeliveryCondition());

    const { listings, total } = await runStockedListingQuery({
      listingRepo: this.marketplaceListingRepository,
      productRepo: this.productRepository,
      filter,
      productIds,
      parsed,
      pagination,
      relevanceOf: relevance ? (l) => relevance.get(String(l.productId)) || 0 : null,
    });

    const pageProductIds = [...new Set(listings.map((l) => String(l.productId)))];
    const products = pageProductIds.length
      ? await this.productRepository.findPublic({ _id: { $in: pageProductIds } })
      : [];
    const productMap = new Map(products.map((p) => [String(p._id), p]));

    const items = listings
      .map((listing) => {
        const product = productMap.get(String(listing.productId));
        if (!product) return null;
        const availableStock = this.productRepository.getAvailableStock(product);
        return {
          ...this._serializeListing(listing, product),
          name: product.title,
          title: product.title,
          brand: product.brand,
          image: product.images?.[0]?.url || null,
          imageUrl: product.images?.[0]?.url || null,
          categoryId: product.categoryId ? String(product.categoryId) : null,
          availableStock,
          stock: availableStock,
          rating: product.rating || 0,
          reviewCount: product.reviewCount || 0,
          createdAt: listing.publishedAt || product.createdAt,
          commerceFlow: toLegacyCommerceFlow(tab),
          marketplaceTab: tab,
        };
      })
      .filter(Boolean);

    return {
      items,
      meta: buildPaginationMeta(pagination.page, pagination.limit, total),
    };
  }

  /**
   * Public, tab-scoped listing cards for an explicit list of product ids
   * (admin-curated sections). Applies the same visibility rules as
   * listPublicForTab: approved + visible listing, approved/non-deleted product.
   * Result keeps the order of `productIds`, with the sold-out ones moved to the end.
   */
  async listPublicByProductIds(tabInput, productIds = []) {
    const tab = resolveTabFromQuery({ marketplaceTab: tabInput });
    if (!tab || !productIds.length) return [];
    await this.marketplaceEngineService.assertTabActive(tab);

    const [listings, products] = await Promise.all([
      this.marketplaceListingRepository.findPublic({ marketplaceTab: tab, productId: { $in: productIds } }),
      this.productRepository.findPublic({ _id: { $in: productIds } }),
    ]);
    const productMap = new Map(products.map((p) => [String(p._id), p]));
    const listingByProduct = new Map();
    listings.forEach((l) => {
      if (!listingByProduct.has(String(l.productId))) listingByProduct.set(String(l.productId), l);
    });

    return productIds
      .map((id) => {
        const product = productMap.get(String(id));
        const listing = listingByProduct.get(String(id));
        if (!product || !listing) return null;
        const availableStock = this.productRepository.getAvailableStock(product);
        return {
          ...this._serializeListing(listing, product),
          name: product.title,
          title: product.title,
          brand: product.brand,
          image: product.images?.[0]?.url || null,
          imageUrl: product.images?.[0]?.url || null,
          categoryId: product.categoryId ? String(product.categoryId) : null,
          availableStock,
          stock: availableStock,
          rating: product.rating || 0,
          reviewCount: product.reviewCount || 0,
          createdAt: listing.publishedAt || product.createdAt,
          commerceFlow: toLegacyCommerceFlow(tab),
          marketplaceTab: tab,
        };
      })
      .filter(Boolean)
      .sort((a, b) => Number(a.availableStock <= 0) - Number(b.availableStock <= 0));
  }

  async getPublicListing(listingId) {
    const listing = await this.marketplaceListingRepository.findPublicOne({ _id: listingId });
    if (!listing) throw AppError.notFound('Listing not found', [{ code: 'LISTING_NOT_FOUND' }]);

    const product = await this.productRepository.findPublicById(listing.productId);
    if (!product) throw AppError.notFound('Product not found');

    return this._serializeListing(listing, product);
  }

  async getProductWithListing(productId, query = {}) {
    const tab = resolveTabFromQuery(query);
    const product = await this.productRepository.findPublicById(productId);
    if (!product) throw AppError.notFound('Product not found');

    if (tab) {
      const listing = await this.marketplaceListingRepository.findPublicOne({
        productId: product._id,
        marketplaceTab: tab,
      });

      if (listing) {
        return {
          product: this._serializeProductEmbed(product),
          listing: this._serializeListing(listing, product),
        };
      }
    }

    const listings = await this.marketplaceListingRepository.findPublic({ productId: product._id });
    const activeListing = listings[0] || null;

    if (activeListing) {
      return {
        product: this._serializeProductEmbed(product),
        listing: this._serializeListing(activeListing, product),
      };
    }

    return {
      product: {
        ...this._serializeProductEmbed(product),
        price: product.price,
        mrp: product.mrp,
      },
      listing: null,
    };
  }

  /**
   * @param {string} listingId listing id (or, from older clients, a product id)
   * @param {string} [marketplaceTab] tab the customer is shopping in — picks
   *   that tab's listing when a product id is passed, never an arbitrary one
   */
  async resolveListingForCart(listingId, marketplaceTab = null) {
    if (!listingId) {
      throw AppError.badRequest('Listing ID is required');
    }
    const mongoose = require('mongoose');
    let listing = null;
    if (mongoose.Types.ObjectId.isValid(listingId)) {
      listing = await this.marketplaceListingRepository.findPublicOne({ _id: listingId });
    }

    if (!listing) {
      // Lookup product by SKU / ID and find active listing
      const product = await this.productRepository.findPublicById(listingId);
      if (product) {
        listing = await this.marketplaceListingRepository.findPublicOne({
          productId: product._id,
          ...(marketplaceTab ? { marketplaceTab } : {}),
        });
        if (listing) {
          const availableStock = this.productRepository.getAvailableStock(product);
          if (availableStock <= 0) {
            throw AppError.conflict('Product is out of stock');
          }
          return { listing, product };
        }
      }
    }

    if (!listing) {
      throw AppError.notFound('Listing not found or not available', [{ code: 'LISTING_NOT_FOUND' }]);
    }

    const product = await this.productRepository.findPublicById(listing.productId);
    if (!product) throw AppError.notFound('Product not found');

    const availableStock = this.productRepository.getAvailableStock(product);
    if (availableStock <= 0) {
      throw AppError.conflict('Product is out of stock');
    }

    return { listing, product };
  }

  /**
   * Moves the listings that were selling at the product's old price to the new one.
   * A listing priced differently on purpose is left alone.
   */
  async followProductPrice(product, previousPrice) {
    const res = await this.marketplaceListingRepository.model.updateMany(
      { productId: product._id, deletedAt: null, price: previousPrice },
      { $set: { price: product.price, mrp: product.mrp || product.price } }
    );
    return { modified: res.modifiedCount || 0 };
  }

  /**
   * Keeps a product's marketplace listings in step with the product's
   * moderation status. Approving a product only flipped Product.status, so the
   * listings seller-created products start with (pending / invisible) never
   * reached the storefront — the product looked "added but not shown".
   *
   * approve  -> pending/draft listings become approved + visible (listings an
   *             admin explicitly rejected or suspended are left alone)
   * reject   -> every live listing of the product is hidden
   */
  async syncListingsWithProductStatus(productIds, status, note = null) {
    const ids = (Array.isArray(productIds) ? productIds : [productIds]).filter(Boolean);
    if (!ids.length) return { modified: 0 };
    const Model = this.marketplaceListingRepository.model;

    if (status === PRODUCT_STATUS.APPROVED) {
      const now = new Date();
      const res = await Model.updateMany(
        {
          productId: { $in: ids },
          deletedAt: null,
          listingStatus: { $in: [LISTING_STATUS.PENDING, LISTING_STATUS.DRAFT] },
        },
        {
          $set: {
            listingStatus: LISTING_STATUS.APPROVED,
            isVisible: true,
            approvedAt: now,
            publishedAt: now,
            rejectedAt: null,
            moderationNote: null,
          },
        }
      );
      return { modified: res.modifiedCount || 0 };
    }

    if (status === PRODUCT_STATUS.REJECTED) {
      const res = await Model.updateMany(
        { productId: { $in: ids }, deletedAt: null },
        { $set: { listingStatus: LISTING_STATUS.REJECTED, isVisible: false, rejectedAt: new Date(), moderationNote: note } }
      );
      return { modified: res.modifiedCount || 0 };
    }
    return { modified: 0 };
  }

  async approveListing(adminId, listingId, note = null) {
    const listing = await this.marketplaceListingRepository.findOne({ _id: listingId, deletedAt: null });
    if (!listing) throw AppError.notFound('Listing not found');

    const updated = await this.marketplaceListingRepository.updateById(listingId, {
      listingStatus: LISTING_STATUS.APPROVED,
      isVisible: true,
      approvedAt: new Date(),
      moderationNote: note,
      rejectedAt: null,
    });

    eventBus.publish('listing.approved', { listingId, adminId });
    return this._serializeListing(updated);
  }

  async rejectListing(adminId, listingId, note = null) {
    const listing = await this.marketplaceListingRepository.findOne({ _id: listingId, deletedAt: null });
    if (!listing) throw AppError.notFound('Listing not found');

    const updated = await this.marketplaceListingRepository.updateById(listingId, {
      listingStatus: LISTING_STATUS.REJECTED,
      isVisible: false,
      rejectedAt: new Date(),
      moderationNote: note,
    });

    return this._serializeListing(updated);
  }

  async suspendListing(adminId, listingId, note = null) {
    const listing = await this.marketplaceListingRepository.findOne({ _id: listingId, deletedAt: null });
    if (!listing) throw AppError.notFound('Listing not found');

    const updated = await this.marketplaceListingRepository.updateById(listingId, {
      listingStatus: LISTING_STATUS.SUSPENDED,
      isVisible: false,
      moderationNote: note,
    });

    return this._serializeListing(updated);
  }

  async listForAdmin(query = {}) {
    const pagination = parsePagination(query);
    const filter = { deletedAt: null };
    if (query.listingStatus) filter.listingStatus = query.listingStatus;
    if (query.marketplaceTab) filter.marketplaceTab = normalizeMarketplaceTab(query.marketplaceTab);

    const [items, total] = await Promise.all([
      this.marketplaceListingRepository.find(filter, {
        sort: { createdAt: -1 },
        skip: pagination.skip,
        limit: pagination.limit,
      }),
      this.marketplaceListingRepository.count(filter),
    ]);

    return {
      items: items.map((item) => this._serializeListing(item)),
      meta: buildPaginationMeta(pagination.page, pagination.limit, total),
    };
  }
}

module.exports = { MarketplaceListingService };
