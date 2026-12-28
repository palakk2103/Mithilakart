const { BaseService } = require('../../core/BaseService');
const Order = require('../../models/Order');
const User = require('../../models/User');
const Seller = require('../../models/Seller');
const Product = require('../../models/Product');
const Return = require('../../models/Return');
const Category = require('../../models/Category');

/** A product with this many units or fewer left to sell is on the Stock Alerts page. */
const LOW_STOCK_UNITS = 10;

class AdminReportService extends BaseService {
  async salesReport(query = {}) {
    const since = this._sinceDate(query.days || 30);
    return Order.aggregate([
      { $match: { createdAt: { $gte: since }, paymentStatus: 'paid' } },
      {
        $group: {
          _id: null,
          totalSales: { $sum: '$total' },
          orderCount: { $sum: 1 },
          avgOrderValue: { $avg: '$total' },
        },
      },
    ]);
  }

  async sellersReport() {
    return Seller.aggregate([
      { $match: { deletedAt: null } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]);
  }

  async usersReport() {
    return User.aggregate([
      { $match: { deletedAt: null } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]);
  }

  async ordersReport(query = {}) {
    const since = this._sinceDate(query.days || 30);
    return Order.aggregate([
      { $match: { createdAt: { $gte: since } } },
      { $group: { _id: '$status', count: { $sum: 1 }, revenue: { $sum: '$total' } } },
    ]);
  }

  /** Totals by default; with `lowStock`, the products that are running out (Stock Alerts page). */
  async inventoryReport(query = {}) {
    if (query.lowStock === true || query.lowStock === 'true') return { items: await this._lowStockProducts() };
    return Product.aggregate([
      { $match: { deletedAt: null } },
      {
        $group: {
          _id: null,
          totalProducts: { $sum: 1 },
          totalStock: { $sum: '$stock' },
          lowStock: { $sum: { $cond: [{ $lte: ['$stock', LOW_STOCK_UNITS] }, 1, 0] } },
        },
      },
    ]);
  }

  /** Emptiest first. Stock = what can still be sold (units held by open orders left out). */
  async _lowStockProducts() {
    const available = { $subtract: [{ $ifNull: ['$stock', 0] }, { $ifNull: ['$reservedStock', 0] }] };
    const products = await Product.find({ deletedAt: null, $expr: { $lte: [available, LOW_STOCK_UNITS] } })
      .select('title sellerId categoryId stock reservedStock')
      .sort({ stock: 1, title: 1 })
      .limit(1000)
      .lean();
    const [sellers, categories] = await Promise.all([
      Seller.find({ _id: { $in: products.map((p) => p.sellerId) } }).select('name storeName').lean(),
      Category.find({ _id: { $in: products.map((p) => p.categoryId) } }).select('name').lean(),
    ]);
    const sellerName = new Map(sellers.map((s) => [String(s._id), s.storeName || s.name]));
    const categoryName = new Map(categories.map((c) => [String(c._id), c.name]));
    return products.map((p) => ({
      id: String(p._id),
      title: p.title,
      categoryName: categoryName.get(String(p.categoryId)) || '',
      sellerName: sellerName.get(String(p.sellerId)) || '',
      stock: Math.max(0, (p.stock || 0) - (p.reservedStock || 0)),
      lowStockThreshold: LOW_STOCK_UNITS,
    }));
  }

  async refundsReport() {
    return Return.aggregate([
      { $match: { deletedAt: null } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]);
  }

  async exportReport(type, query = {}) {
    const generators = {
      sales: () => this.salesReport(query),
      sellers: () => this.sellersReport(),
      users: () => this.usersReport(),
      orders: () => this.ordersReport(query),
      inventory: () => this.inventoryReport(),
      refunds: () => this.refundsReport(),
    };

    const data = await (generators[type] || generators.orders)();
    const csv = `report,${type}\n${JSON.stringify(data)}\n`;
    return { contentType: 'text/csv', filename: `${type}-report.csv`, body: csv };
  }

  _sinceDate(days) {
    const d = new Date();
    d.setDate(d.getDate() - Number(days));
    return d;
  }
}

module.exports = { AdminReportService };
