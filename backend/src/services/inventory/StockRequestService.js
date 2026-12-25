const { BaseService } = require('../../core/BaseService');
const { AppError } = require('../../utils/AppError');
const { logger } = require('../../utils/logger');

const IN_STOCK = {
  $expr: { $gt: [{ $subtract: [{ $ifNull: ['$stock', 0] }, { $ifNull: ['$reservedStock', 0] }] }, 0] },
};

/** "Notify me" on sold-out products: customer requests, seller demand, restock alerts. */
class StockRequestService extends BaseService {
  constructor({ stockRequestRepository, productRepository, sellerRepository, notificationService }) {
    super(stockRequestRepository);
    this.stockRequestRepository = stockRequestRepository;
    this.productRepository = productRepository;
    this.sellerRepository = sellerRepository;
    this.notificationService = notificationService;
    this.timer = null;
    this.running = false;
  }

  /** A missing id would turn "my requests" into everyone's. */
  _requireCustomer(userId) {
    if (!userId) throw AppError.unauthorized();
  }

  async request(userId, productId) {
    this._requireCustomer(userId);
    const product = await this.productRepository.findPublicById(productId);
    if (!product) throw AppError.notFound('Product not found');
    if (this.productRepository.getAvailableStock(product) > 0) {
      throw AppError.conflict('This product is in stock now — you can order it', [{ code: 'PRODUCT_IN_STOCK' }]);
    }

    const added = await this.stockRequestRepository.addPending({
      userId, productId: product._id, sellerId: product.sellerId,
    });
    if (added) await this._tellSeller(product, true);
    return { productId: String(product._id), requested: true };
  }

  async cancel(userId, productId) {
    this._requireCustomer(userId);
    const removed = await this.stockRequestRepository.removePending(userId, productId);
    if (removed) {
      const product = await this.productRepository.findById(productId);
      if (product) await this._tellSeller(product, false);
    }
    return { productId: String(productId), requested: false };
  }

  async listMine(userId) {
    this._requireCustomer(userId);
    const rows = await this.stockRequestRepository.findPendingByUser(userId);
    return { productIds: rows.map((row) => String(row.productId)) };
  }

  /** Admin view: every product customers are waiting for. */
  async listDemand() {
    const demand = await this.stockRequestRepository.demandByProduct({ limit: 200 });
    if (!demand.length) return { items: [] };

    const products = await this.productRepository.find({ _id: { $in: demand.map((row) => row._id) }, deletedAt: null });
    const sellers = await this.sellerRepository.find({ _id: { $in: products.map((p) => p.sellerId) } });
    const productById = new Map(products.map((p) => [String(p._id), p]));
    const sellerById = new Map(sellers.map((s) => [String(s._id), s]));

    return {
      items: demand.filter((row) => productById.has(String(row._id))).map((row) => {
        const product = productById.get(String(row._id));
        const seller = sellerById.get(String(product.sellerId));
        return {
          productId: String(product._id),
          title: product.title,
          image: product.images?.[0]?.url || '',
          sellerName: seller?.storeName || seller?.name || '—',
          stock: this.productRepository.getAvailableStock(product),
          waiting: row.waiting,
          lastRequestedAt: row.lastRequestedAt,
        };
      }),
    };
  }

  async _tellSeller(product, isNewRequest) {
    try {
      const waiting = await this.stockRequestRepository.countPending(product._id);
      await this.notificationService.syncSellerStockRequest({
        sellerId: product.sellerId,
        productId: product._id,
        title: product.title,
        waiting,
        isNewRequest,
      });
    } catch (error) {
      // The request itself is saved; the seller still sees it on the inventory page.
      logger.warn({ err: error }, 'Seller stock-request notification failed');
    }
  }

  /**
   * Notifies everyone waiting on a product that can be ordered again. Stock changes from
   * many places (seller, admin, bulk import, cancelled orders), so this checks the stock
   * itself rather than hooking each of them. Returns how many customers were told.
   */
  async processRestocks() {
    if (this.running) return 0;
    this.running = true;
    let notified = 0;
    try {
      const ids = await this.stockRequestRepository.pendingProductIds();
      if (!ids.length) return 0;

      const products = await this.productRepository.findPublic(
        { _id: { $in: ids }, ...IN_STOCK },
        { select: '_id title sellerId', limit: 200 }
      );

      for (const product of products) {
        const productId = String(product._id);
        const waiting = await this.stockRequestRepository.findPendingByProduct(product._id);
        for (const row of waiting) {
          if (!await this.stockRequestRepository.claim(row._id)) continue;
          try {
            await this.notificationService.notifyBackInStock({ userId: row.userId, productId, title: product.title });
            notified += 1;
          } catch (error) {
            logger.warn({ err: error }, 'Back-in-stock notification failed — will retry');
            await this.stockRequestRepository.release(row._id);
          }
        }
        await this.notificationService.closeSellerStockRequest({ sellerId: product.sellerId, productId });
      }
      return notified;
    } finally {
      this.running = false;
    }
  }

  start(intervalMs = 60 * 1000) {
    if (this.timer) return;
    const run = () => this.processRestocks().catch((err) => logger.error({ err }, 'Back-in-stock check failed'));
    run();
    this.timer = setInterval(run, intervalMs);
    this.timer.unref?.();
  }

  stop() {
    clearInterval(this.timer);
    this.timer = null;
  }
}

module.exports = { StockRequestService };
