const { BaseService } = require('../../core/BaseService');
const { AppError } = require('../../utils/AppError');
const { PRODUCT_STATUS, CACHE_KEYS, CACHE_TTL } = require('../../constants/catalog');
const { parsePagination, buildPaginationMeta } = require('../../utils/pagination');
const { buildListFilters, applyCommerceFlowFilter } = require('../../utils/filter');
const { resolveTabFromQuery } = require('../../utils/marketplaceTab');
const { buildSearchQuery } = require('../../utils/search');
const { buildSortQuery } = require('../../utils/sort');
const { eventBus } = require('../../events/EventBus');
const { findRankedMatches } = require('../../utils/searchMatch');
const { textSearchFilter } = require('../../utils/adminSearch');
const { withCategoryMatch, normalizeAdditionalCategoryIds } = require('../../utils/productCategories');

class ProductService extends BaseService {
  constructor(productRepository, productVariantRepository, categoryRepository, cacheService, marketplaceListingService = null, translationService = null) {
    super(productRepository);
    this.productRepository = productRepository;
    this.productVariantRepository = productVariantRepository;
    this.categoryRepository = categoryRepository;
    this.cacheService = cacheService;
    this.marketplaceListingService = marketplaceListingService;
    this.translationService = translationService;
  }

  async listPublic(query = {}) {
    if (this.marketplaceListingService && resolveTabFromQuery(query)) {
      return this.marketplaceListingService.listPublicForTab(query);
    }
    const pagination = parsePagination(query);
    const filters = buildListFilters(query, {
      exactFields: ['commerceFlow', 'brand'],
      rangeFields: [{ minKey: 'minPrice', maxKey: 'maxPrice', field: 'price' }],
      baseFilter: {},
    });

    let categoryScope = null;
    if (query.categoryId) {
      categoryScope = await this._getCategorySubtreeIds(query.categoryId);
      delete filters.categoryId;
    }

    const minRating = Number(query.minRating);
    if (Number.isFinite(minRating) && minRating > 0) filters.rating = { $gte: Math.min(minRating, 5) };

    const searchFilter = buildSearchQuery(query, { fields: ['title', 'description', 'brand', 'tags'] });
    const sort = buildSortQuery(query, {
      allowedFields: ['createdAt', 'price', 'rating', 'title'],
      defaultSort: { createdAt: -1 },
    });
    // _id tiebreaker keeps skip/limit batches stable (no repeats/gaps)
    if (sort && typeof sort === 'object' && !('_id' in sort)) sort._id = -1;

    let combinedFilter = applyCommerceFlowFilter({ ...filters, ...searchFilter }, query);
    if (categoryScope) combinedFilter = withCategoryMatch(combinedFilter, categoryScope);

    const [items, total] = await Promise.all([
      this.productRepository.findPublic(combinedFilter, {
        sort,
        skip: pagination.skip,
        limit: pagination.limit,
      }),
      this.productRepository.countPublic(combinedFilter),
    ]);

    const lang = query.lang || 'en';
    const serializedItems = await Promise.all(
      items.map(async (item) => this._withFlashSalePrice(this._serializeListItem(item, lang), item._id))
    );

    return {
      items: serializedItems,
      meta: buildPaginationMeta(pagination.page, pagination.limit, total),
    };
  }

  async _getCategorySubtreeIds(categoryId) {
    if (!categoryId || !this.categoryRepository) return [categoryId];
    try {
      return await this.categoryRepository.findSubtreeIds(categoryId);
    } catch {
      return [categoryId];
    }
  }

  async listByCategory(categoryId, query = {}) {
    await this._ensureCategoryExists(categoryId);
    return this.listPublic({ ...query, categoryId });
  }

  async searchPublic(query = {}) {
    const searchTerm = query.q || query.search;
    if (!searchTerm) {
      throw AppError.validation('Search query is required');
    }

    // Same tab-scoping fix as listPublic() (production readiness audit,
    // 2026-08-25): without this, search always hit the unscoped legacy
    // Product query regardless of marketplaceTab — live-confirmed a
    // quick_shop-only product ("Atta") was returned identically whether
    // searched with marketplaceTab=mithilak or no tab at all.
    if (this.marketplaceListingService && resolveTabFromQuery(query)) {
      return this.marketplaceListingService.listPublicForTab(query);
    }

    const pagination = parsePagination(query);
    const filter = applyCommerceFlowFilter(
      buildListFilters(query, { exactFields: ['commerceFlow'] }),
      query
    );

    const matches = await findRankedMatches({
      productRepository: this.productRepository,
      categoryRepository: this.categoryRepository,
      term: searchTerm,
      baseFilter: filter,
    });
    const pageIds = matches.slice(pagination.skip, pagination.skip + pagination.limit).map((m) => m._id);
    const docs = pageIds.length ? await this.productRepository.findPublic({ _id: { $in: pageIds } }) : [];
    const byId = new Map(docs.map((d) => [String(d._id), d]));
    const items = pageIds.map((id) => byId.get(String(id))).filter(Boolean);
    const total = matches.length;

    const lang = query.lang || 'en';
    return {
      items: items.map((item) => this._serializeListItem(item, lang)),
      meta: buildPaginationMeta(pagination.page, pagination.limit, total),
    };
  }

  async getPublicById(id, query = {}) {
    const lang = query.lang || 'en';
    if (this.marketplaceListingService && resolveTabFromQuery(query)) {
      return this.marketplaceListingService.getProductWithListing(id, query);
    }

    const cacheKey = CACHE_KEYS.productDetail(id, lang);
    const cached = await this.cacheService.get(cacheKey);
    if (cached) return this._withLiveStock(cached);

    const product = await this.productRepository.findPublicById(id);
    if (!product) {
      throw AppError.notFound('Product not found');
    }

    const variants = await this.productVariantRepository.findByProductId(product._id);
    let payload = this._serializeDetail(product, variants, lang);
    payload = await this._withFlashSalePrice(payload, product._id);

    await this.cacheService.set(cacheKey, payload, CACHE_TTL.PRODUCT_DETAIL);
    return payload;
  }

  setPromotionService(promotionService) {
    this.promotionService = promotionService;
  }

  async _withFlashSalePrice(serialized, productId) {
    if (!this.promotionService) return serialized;
    const salePrice = await this.promotionService.getFlashSalePrice(productId);
    if (salePrice != null && salePrice < serialized.price) {
      return {
        ...serialized,
        price: salePrice,
        flashSalePrice: salePrice,
        mrp: serialized.mrp || serialized.price,
      };
    }
    return serialized;
  }

  async listAdmin(query = {}) {
    const pagination = parsePagination(query);
    const filters = applyCommerceFlowFilter(
      buildListFilters(query, {
        exactFields: ['status', 'sellerId', 'categoryId', 'commerceFlow'],
        dateRange: { fromKey: 'from', toKey: 'to', field: 'createdAt' },
      }),
      query
    );
    // The search box of the admin product pickers.
    const text = textSearchFilter(query.search || query.q, ['title', 'brand', 'sku', 'tags']);
    if (text) filters.$and = [...(filters.$and || []), ...text.$and];

    const sort = buildSortQuery(query, {
      allowedFields: ['createdAt', 'price', 'title', 'status'],
      defaultSort: { createdAt: -1 },
    });

    const [items, total] = await Promise.all([
      this.productRepository.findAdmin(filters, {
        sort,
        skip: pagination.skip,
        limit: pagination.limit,
      }),
      this.productRepository.countAdmin(filters),
    ]);

    return {
      items: items.map((item) => this._serializeAdminItem(item)),
      meta: buildPaginationMeta(pagination.page, pagination.limit, total),
    };
  }

  async getAdminById(id) {
    const product = await this.productRepository.findById(id);
    if (!product || product.deletedAt) {
      throw AppError.notFound('Product not found');
    }

    const variants = await this.productVariantRepository.findByProductId(id);
    return this._serializeDetail(product, variants);
  }

  async approve(id, adminId) {
    const product = await this.getAdminById(id);
    if (product.status === PRODUCT_STATUS.APPROVED) {
      return product;
    }

    await this.productRepository.updateStatus(id, PRODUCT_STATUS.APPROVED);
    await this.productRepository.updateById(id, { masterStatus: PRODUCT_STATUS.APPROVED });
    await this._syncListingStatus([id], PRODUCT_STATUS.APPROVED);
    await this._invalidateProductCache(id);
    eventBus.publish('product.approved', { productId: id, adminId });
    return this.getAdminById(id);
  }

  async reject(id, moderationNote, adminId) {
    await this.getAdminById(id);
    await this.productRepository.updateStatus(id, PRODUCT_STATUS.REJECTED, moderationNote);
    await this._syncListingStatus([id], PRODUCT_STATUS.REJECTED, moderationNote);
    await this._invalidateProductCache(id);
    eventBus.publish('product.rejected', { productId: id, adminId, moderationNote });
    return this.getAdminById(id);
  }

  async delete(id) {
    await this.getAdminById(id);
    await this.productRepository.softDelete(id);
    await this._invalidateProductCache(id);
  }

  async update(id, data) {
    const existing = await this.getAdminById(id);
    if (data.categoryId) {
      const category = await this.categoryRepository.findById(data.categoryId);
      if (!category || category.deletedAt) throw AppError.notFound('Category not found');
    }

    if (data.categoryIds !== undefined || data.categoryId) {
      const extras = normalizeAdditionalCategoryIds(
        data.categoryIds !== undefined ? data.categoryIds : existing.categoryIds,
        data.categoryId || existing.categoryId
      );
      for (const id of extras) {
        const category = await this.categoryRepository.findById(id);
        if (!category || category.deletedAt) throw AppError.notFound(`Category not found: ${id}`);
      }
      data.categoryIds = extras;
    }

    if (this.translationService && (data.title !== undefined || data.description !== undefined)) {
      try {
        const titleToTrans = data.title !== undefined ? data.title : existing.title;
        const descToTrans = data.description !== undefined ? data.description : (existing.description || '');
        const trans = await this.translationService.translateFields({
          title: titleToTrans,
          description: descToTrans,
        });
        data.translations = { ...(existing.translations || {}), ...(data.translations || {}), ...trans };
      } catch (_err) {
        // Safe fallback
      }
    }

    const prevPrice = Number(existing.price || 0);
    const prevMrp = Number(existing.mrp || 0);
    const updated = await this.productRepository.updateById(id, data);
    await this._invalidateProductCache(id);
    if (updated && (Number(updated.price) !== prevPrice || Number(updated.mrp) !== prevMrp)) {
      await this.marketplaceListingService?.followProductPrice?.(updated, prevPrice);
    }
    return updated;
  }


  /**
   * Admin declares that several sellers' products are the SAME sellable item.
   * Only then can the fulfilment engine substitute one seller for another
   * (see Product.catalogKey). A wrong key ships the customer a different
   * product, so this is explicit and admin-only — never derived from titles.
   */
  async setCatalogKey(ids, catalogKey) {
    if (!Array.isArray(ids) || ids.length === 0) throw AppError.validation('Product ids are required');
    const key = catalogKey === null || catalogKey === undefined || String(catalogKey).trim() === ''
      ? null
      : String(catalogKey).trim().toUpperCase();
    await this.productRepository.setCatalogKey(ids, key);
    await Promise.all(ids.map((id) => this._invalidateProductCache(id)));
    return { updatedCount: ids.length, catalogKey: key };
  }

  async bulkAction(ids, action) {
    if (!Array.isArray(ids) || ids.length === 0) {
      throw AppError.validation('Product ids are required');
    }

    if (ids.length > 100) {
      throw AppError.validation('Maximum 100 products per bulk request');
    }

    if (action === 'approve') {
      await this.productRepository.bulkUpdateStatus(ids, PRODUCT_STATUS.APPROVED);
      await this._syncListingStatus(ids, PRODUCT_STATUS.APPROVED);
    } else if (action === 'reject') {
      await this.productRepository.bulkUpdateStatus(ids, PRODUCT_STATUS.REJECTED);
      await this._syncListingStatus(ids, PRODUCT_STATUS.REJECTED, 'Bulk rejection');
    } else if (action === 'delete') {
      await this.productRepository.softDeleteMany(ids);
    } else {
      throw AppError.validation('Invalid bulk action');
    }

    await Promise.all(ids.map((id) => this._invalidateProductCache(id)));

    return { updatedCount: ids.length, action };
  }

  /** Propagates a moderation decision to the product's marketplace listings (never blocks the decision). */
  async _syncListingStatus(ids, status, note = null) {
    if (!this.marketplaceListingService?.syncListingsWithProductStatus) return;
    try {
      await this.marketplaceListingService.syncListingsWithProductStatus(ids, status, note);
    } catch (_err) {
      // Best-effort: the product decision itself already succeeded.
    }
  }

  async _ensureCategoryExists(categoryId) {
    const category = await this.categoryRepository.findById(categoryId);
    if (!category || category.deletedAt || !category.isActive) {
      throw AppError.notFound('Category not found');
    }
  }

  async _invalidateProductCache(productId) {
    const langs = ['en', 'hi', 'mai'];
    await Promise.all(
      langs.map((l) => this.cacheService.del(CACHE_KEYS.productDetail(productId, l)))
    );
  }

  _serializeListItem(product, lang = 'en') {
    const isLocalized = lang && lang !== 'en';
    const localizedTitle = (isLocalized && product.translations?.[lang]?.title) || product.title;

    return {
      id: product._id,
      title: localizedTitle,
      originalTitle: product.title,
      translations: product.translations || {},
      price: product.price,
      mrp: product.mrp,
      stock: product.stock,
      categoryId: product.categoryId,
      categoryIds: product.categoryIds || [],
      images: product.images,
      videos: product.videos,
      commerceFlows: product.commerceFlows,
      rating: product.rating,
      reviewCount: product.reviewCount,
      brand: product.brand,
    };
  }

  _serializeAdminItem(product) {
    return {
      ...this._serializeListItem(product, 'en'),
      sellerId: product.sellerId,
      sku: product.sku,
      status: product.status,
      moderationNote: product.moderationNote,
      createdAt: product.createdAt,
    };
  }

  /** The page is cached, the stock is not: "Sold Out" has to be true right now. */
  async _withLiveStock(payload) {
    const product = await this.productRepository.findById(payload.id);
    if (!product) return payload;
    return {
      ...payload,
      stock: product.stock,
      availableStock: Math.max(0, (product.stock || 0) - (product.reservedStock || 0)),
    };
  }

  _serializeDetail(product, variants = [], lang = 'en') {
    const isLocalized = lang && lang !== 'en';
    const localizedTitle = (isLocalized && product.translations?.[lang]?.title) || product.title;
    const localizedDesc = (isLocalized && product.translations?.[lang]?.description) || product.description;

    return {
      ...this._serializeAdminItem(product),
      // What can still be ordered: units held by unfinished orders are not available.
      availableStock: Math.max(0, (product.stock || 0) - (product.reservedStock || 0)),
      title: localizedTitle,
      originalTitle: product.title,
      description: localizedDesc,
      originalDescription: product.description,
      translations: product.translations || {},
      tags: product.tags,
      attributes: product.attributes,
      pickupCoordinates: product.pickupCoordinates || null,
      pickupAddress: product.pickupAddress || null,
      city: product.city || null,
      variants: variants.map((variant) => {
        const localizedVariantName = (isLocalized && variant.translations?.[lang]?.name) || variant.name;
        return {
          id: variant._id,
          name: localizedVariantName,
          originalName: variant.name,
          translations: variant.translations || {},
          sku: variant.sku,
          price: variant.price,
          mrp: variant.mrp,
          stock: variant.stock,
          attributes: variant.attributes,
        };
      }),
    };
  }
}

module.exports = {
  ProductService,
};
