const { BaseRepository } = require('../core/BaseRepository');
const SavedForLater = require('../models/SavedForLater');

class SavedForLaterRepository extends BaseRepository {
  constructor() {
    super(SavedForLater);
  }

  async findByUser(userId, options = {}) {
    return this.find({ userId }, options);
  }

  async countByUser(userId) {
    return this.count({ userId });
  }

  async findEntry(userId, productId, marketplaceTab) {
    return this.findOne({ userId, productId, marketplaceTab });
  }

  /** Saves again what is already saved in this tab by adding the quantities (capped at `max`). */
  async upsertAdd(userId, productId, marketplaceTab, quantity, max = 99) {
    const existing = await this.findEntry(userId, productId, marketplaceTab);
    if (existing) {
      return this.model.findOneAndUpdate(
        { _id: existing._id },
        { $set: { quantity: Math.min(max, (Number(existing.quantity) || 1) + quantity) } },
        { new: true }
      );
    }
    return this.model.create({ userId, productId, marketplaceTab, quantity: Math.min(max, quantity) });
  }

  async removeEntry(userId, productId, marketplaceTab) {
    return this.model.deleteOne({ userId, productId, marketplaceTab });
  }
}

module.exports = { SavedForLaterRepository };
