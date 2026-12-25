const mongoose = require('mongoose');
const { BaseRepository } = require('../core/BaseRepository');
const StockRequest = require('../models/StockRequest');

class StockRequestRepository extends BaseRepository {
  constructor() {
    super(StockRequest);
  }

  /** Opens a pending request. Returns false when this customer already has one. */
  async addPending({ userId, productId, sellerId }) {
    try {
      const result = await this.model.updateOne(
        { userId, productId, status: 'pending' },
        { $setOnInsert: { sellerId } },
        { upsert: true }
      );
      return result.upsertedCount > 0;
    } catch (error) {
      if (error?.code === 11000) return false; // two taps at once
      throw error;
    }
  }

  async removePending(userId, productId) {
    const result = await this.model.deleteOne({ userId, productId, status: 'pending' });
    return result.deletedCount > 0;
  }

  async countPending(productId) {
    return this.count({ productId, status: 'pending' });
  }

  async findPendingByUser(userId) {
    return this.find({ userId, status: 'pending' }, { sort: { createdAt: -1 }, limit: 200 });
  }

  async pendingProductIds() {
    return this.model.distinct('productId', { status: 'pending' });
  }

  async findPendingByProduct(productId, limit = 500) {
    return this.find({ productId, status: 'pending' }, { sort: { createdAt: 1 }, limit });
  }

  /** Atomically takes a pending request so two server instances never notify twice. */
  async claim(id) {
    return this.model.findOneAndUpdate(
      { _id: id, status: 'pending' },
      { $set: { status: 'notified', notifiedAt: new Date() } }
    );
  }

  async release(id) {
    await this.model.updateOne({ _id: id }, { $set: { status: 'pending', notifiedAt: null } });
  }

  /** Waiting customers per product, most wanted first. Pass sellerId to limit to one seller. */
  async demandByProduct({ sellerId = null, limit = 500 } = {}) {
    const match = { status: 'pending' };
    if (sellerId) match.sellerId = new mongoose.Types.ObjectId(String(sellerId));
    return this.model.aggregate([
      { $match: match },
      { $group: { _id: '$productId', waiting: { $sum: 1 }, lastRequestedAt: { $max: '$createdAt' } } },
      { $sort: { waiting: -1, lastRequestedAt: -1 } },
      { $limit: limit },
    ]);
  }
}

module.exports = { StockRequestRepository };
