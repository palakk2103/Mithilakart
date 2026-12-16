const mongoose = require('mongoose');
const { headingMediaSchema } = require('./headingMediaSchema');

/**
 * Section-wide settings of the "Purohit & Ritual Services" module (one document, key 'default').
 * The defaults mirror what the storefront showed while this data still lived in the browser.
 */
const str = (def, max = 200) => ({ type: String, default: def, trim: true, maxlength: max });

const purohitSettingSchema = new mongoose.Schema(
  {
    key: { type: String, default: 'default', unique: true },
    sectionVisible: { type: Boolean, default: true },
    heading: str('Mithila Purohit & Ritual Services'),
    subheading: str('Book experienced, verified purohits for every sanskar and puja', 300),
    ritualsTitle: str('Choose your ritual'),
    panditsTitle: str('Popular Purohit services'),
    maxHomeRituals: { type: Number, default: 12, min: 1, max: 100 },
    maxHomeServices: { type: Number, default: 12, min: 1, max: 100 },
    // Optional icon / emoji / photo beside each heading (null = none).
    headingMedia: { type: headingMediaSchema, default: null },
    subheadingMedia: { type: headingMediaSchema, default: null },
    ritualsTitleMedia: { type: headingMediaSchema, default: null },
    panditsTitleMedia: { type: headingMediaSchema, default: null },
    posterVerifiedText: str('Verified Purohit'),
    posterAvailableText: str('Available for Puja Services'),
    posterUnavailableText: str('Currently not available'),
    posterQualificationsTitle: str('Qualifications'),
    posterFooterText: str('Book Your Puja with Trusted Mithila Purohit'),
    posterPriceLabel: str('Dakshina', 60),
    posterTemplateImage: { type: String, default: '', maxlength: 2048 },
    timeSlots: {
      type: [String],
      default: () => ['06:00 – 08:00 AM', '08:00 – 10:00 AM', '10:00 AM – 12:00 PM', '04:00 – 06:00 PM', '06:00 – 08:00 PM'],
    },
    minLeadDays: { type: Number, default: 1, min: 0, max: 365 },
    maxAdvanceDays: { type: Number, default: 90, min: 1, max: 730 },
    slotHoldMinutes: { type: Number, default: 10, min: 1, max: 120 },
  },
  { timestamps: true, collection: 'purohit_settings' }
);

module.exports = mongoose.models.PurohitSetting || mongoose.model('PurohitSetting', purohitSettingSchema);
