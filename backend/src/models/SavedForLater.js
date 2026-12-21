const mongoose = require('mongoose');
const { MARKETPLACE_TAB_VALUES } = require('../constants/marketplace');

/**
 * "Saved for Later": a product the shopper took out of one tab's cart to buy another day.
 * Unlike the wishlist it belongs to exactly ONE tab (the cart it came from) and remembers the quantity.
 */
const savedForLaterSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    marketplaceTab: { type: String, enum: MARKETPLACE_TAB_VALUES, required: true },
    quantity: { type: Number, default: 1, min: 1, max: 99 },
  },
  { timestamps: true, collection: 'saved_for_later' }
);

savedForLaterSchema.index({ userId: 1, productId: 1, marketplaceTab: 1 }, { unique: true });

module.exports = mongoose.models.SavedForLater || mongoose.model('SavedForLater', savedForLaterSchema);
