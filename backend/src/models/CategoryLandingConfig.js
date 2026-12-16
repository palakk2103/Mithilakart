const mongoose = require('mongoose');
const { headingMediaSchema } = require('./headingMediaSchema');

// One document per main category. Absent document == defaults (enabled, natural order).
const categoryLandingConfigSchema = new mongoose.Schema(
  {
    categoryId: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: true },
    enabled: { type: Boolean, default: true },
    // e.g. ["banner", "subcategories", "section:<id>", ...]
    blockOrder: { type: [String], default: [] },
    // Optional heading shown above the sub-category tiles on this category's landing page (blank = none).
    subcategoriesTitle: { type: String, default: '', trim: true, maxlength: 80 },
    // Optional emoji / icon / small photo shown to the left or right of subcategoriesTitle.
    subcategoriesTitleMedia: { type: headingMediaSchema, default: null },
  },
  { timestamps: true, collection: 'category_landing_configs' }
);

categoryLandingConfigSchema.index({ categoryId: 1 }, { unique: true });

module.exports =
  mongoose.models.CategoryLandingConfig ||
  mongoose.model('CategoryLandingConfig', categoryLandingConfigSchema);
