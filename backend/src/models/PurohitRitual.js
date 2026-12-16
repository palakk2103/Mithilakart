const mongoose = require('mongoose');

/** A puja category shown on the Mithilak home (Satyanarayan, Vivah, ...). */
const purohitRitualSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    image: { type: String, default: '', maxlength: 2048 },
    artPalette: { type: Number, default: 0 },
    description: { type: String, default: '', trim: true, maxlength: 500 },
    order: { type: Number, default: 0 },
    active: { type: Boolean, default: true },
    featured: { type: Boolean, default: false },
    // Card template used for this ritual's pandit posters (blank = section default).
    posterTemplateImage: { type: String, default: '', maxlength: 2048 },
    // The storefront category this ritual belongs to (e.g. Pooja Purohit > Griha Pravesh Pooja):
    // opening that category lists this ritual's purohits.
    categoryId: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', default: null },
    // Id this record had while the catalogue lived in the admin's browser (import only).
    legacyId: { type: String, default: null },
  },
  { timestamps: true, collection: 'purohit_rituals' }
);

purohitRitualSchema.index({ order: 1 });
purohitRitualSchema.index({ legacyId: 1 }, { sparse: true });
purohitRitualSchema.index({ categoryId: 1 });

module.exports = mongoose.models.PurohitRitual || mongoose.model('PurohitRitual', purohitRitualSchema);
