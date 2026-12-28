const mongoose = require('mongoose');
const { COMMERCE_FLOW_VALUES, BANNER_ASPECT_RATIOS } = require('../constants/catalog');

const bannerSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    imageUrl: { type: String, required: true },
    linkUrl: { type: String, default: null },
    // Optional category-landing fields. categoryId null = global flow banner (legacy behaviour).
    categoryId: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', default: null },
    mobileImageUrl: { type: String, default: null },
    subtitle: { type: String, default: '' },
    ctaText: { type: String, default: '' },
    commerceFlow: { type: String, enum: COMMERCE_FLOW_VALUES, default: 'standard' },
    // Shape the banner is shown in (e.g. '3:4', '16:9'). null = the section's built-in layout.
    aspectRatio: { type: String, enum: [...BANNER_ASPECT_RATIOS, null], default: null },
    // CART-1: 'cart' banners show in the carousel at the top of the cart, not on home.
    // 'listing' banners sit on a category listing page (Mithilak sidebar page) and may target ANY category level.
    // 'tab_top' banners are the portrait (3:4) slider at the very top of the Quick Shop / Fresh & Groceries home.
    // 'page' banners sit on any other customer page (wishlist, checkout ...), named by pageKey.
    placement: { type: String, enum: ['home', 'cart', 'listing', 'tab_top', 'page'], default: 'home' },
    pageKey: { type: String, default: null },
    startDate: { type: Date, default: null },
    endDate: { type: Date, default: null },
    sortOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
    deletedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    collection: 'banners',
  }
);

bannerSchema.index({ commerceFlow: 1, isActive: 1, sortOrder: 1 });
bannerSchema.index({ categoryId: 1, isActive: 1, sortOrder: 1 });

module.exports = mongoose.models.Banner || mongoose.model('Banner', bannerSchema);
