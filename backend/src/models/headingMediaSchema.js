const mongoose = require('mongoose');
const {
  HEADING_MEDIA_TYPES,
  HEADING_MEDIA_POSITIONS,
  HEADING_ICON_KEYS,
} = require('../constants/headingMedia');

// Optional visual badge (emoji, curated icon, or small photo/PNG) rendered to the
// left or right of an admin-configured heading or sub-heading.
// Null/undefined on the parent document keeps built-in default icons (if any).
const headingMediaSchema = new mongoose.Schema(
  {
    type: { type: String, enum: HEADING_MEDIA_TYPES, default: 'none' },
    emoji: { type: String, default: '', trim: true, maxlength: 16 },
    iconKey: { type: String, enum: [...HEADING_ICON_KEYS, null], default: null },
    imageUrl: { type: String, default: '', trim: true, maxlength: 2048 },
    position: { type: String, enum: HEADING_MEDIA_POSITIONS, default: 'left' },
  },
  { _id: false }
);

module.exports = { headingMediaSchema };

