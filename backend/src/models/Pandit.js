const mongoose = require('mongoose');

/** One purohit (a person). Their priced offerings per ritual live in PurohitService. */
const panditSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    image: { type: String, default: '', maxlength: 2048 },
    designation: { type: String, default: '', trim: true, maxlength: 160 },
    institution: { type: String, default: '', trim: true, maxlength: 200 },
    available: { type: Boolean, default: true },
    qualifications: { type: String, default: '', maxlength: 1500 },
    experienceYears: { type: Number, default: 0, min: 0, max: 100 },
    specializations: { type: [String], default: [] },
    description: { type: String, default: '', maxlength: 2000 },
    verified: { type: Boolean, default: false },
    active: { type: Boolean, default: true },
    languages: { type: [String], default: () => ['Hindi'] },
    location: { type: String, default: '', trim: true, maxlength: 120 },
    serviceAreas: { type: [String], default: [] },
    onlineAvailable: { type: Boolean, default: false },
    workingDays: { type: [Number], default: () => [0, 1, 2, 3, 4, 5, 6] },
    gallery: { type: [String], default: [] },
    // Never sent to the public catalogue: shown to a customer only once a booking is confirmed.
    phone: { type: String, default: '', trim: true, maxlength: 20 },
    isSample: { type: Boolean, default: false },
    legacyId: { type: String, default: null },
  },
  { timestamps: true, collection: 'purohit_pandits' }
);

panditSchema.index({ legacyId: 1 }, { sparse: true });

module.exports = mongoose.models.Pandit || mongoose.model('Pandit', panditSchema);
