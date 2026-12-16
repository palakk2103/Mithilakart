const mongoose = require('mongoose');

/** A pandit card: one purohit offering one ritual at a price. */
const purohitServiceSchema = new mongoose.Schema(
  {
    panditId: { type: mongoose.Schema.Types.ObjectId, ref: 'Pandit', required: true },
    ritualId: { type: mongoose.Schema.Types.ObjectId, ref: 'PurohitRitual', required: true },
    price: { type: Number, required: true, min: 0 },
    mrp: { type: Number, default: null, min: 0 },
    duration: { type: String, default: '', trim: true, maxlength: 60 },
    note: { type: String, default: '', trim: true, maxlength: 500 },
    active: { type: Boolean, default: true },
    featured: { type: Boolean, default: false },
    showOnHome: { type: Boolean, default: false },
    homeOrder: { type: Number, default: 0 },
    badgeLine1: { type: String, default: '', trim: true, maxlength: 40 },
    badgeLine2: { type: String, default: '', trim: true, maxlength: 40 },
    templateImage: { type: String, default: '', maxlength: 2048 },
    inPerson: { type: Boolean, default: true },
    online: { type: Boolean, default: false },
    travelCharge: { type: Number, default: null, min: 0 },
    samagriPrice: { type: Number, default: null, min: 0 },
    isSample: { type: Boolean, default: false },
    legacyId: { type: String, default: null },
  },
  { timestamps: true, collection: 'purohit_services' }
);

purohitServiceSchema.index({ panditId: 1, ritualId: 1 }, { unique: true });
purohitServiceSchema.index({ ritualId: 1 });
purohitServiceSchema.index({ legacyId: 1 }, { sparse: true });

module.exports = mongoose.models.PurohitService || mongoose.model('PurohitService', purohitServiceSchema);
