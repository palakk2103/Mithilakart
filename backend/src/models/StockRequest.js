const mongoose = require('mongoose');

/**
 * A customer asking to be told when a sold-out product is available again.
 * Pending rows are also the demand signal the product's seller and the admin see.
 */
const stockRequestSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    sellerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Seller', required: true },
    status: { type: String, enum: ['pending', 'notified'], default: 'pending' },
    notifiedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: 'stock_requests' }
);

// One open request per customer per product.
stockRequestSchema.index(
  { userId: 1, productId: 1 },
  { unique: true, partialFilterExpression: { status: 'pending' } }
);
stockRequestSchema.index({ status: 1, productId: 1 });
stockRequestSchema.index({ sellerId: 1, status: 1 });

module.exports = mongoose.models.StockRequest || mongoose.model('StockRequest', stockRequestSchema);
