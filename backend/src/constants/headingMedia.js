const { HEADER_CHIP_ICON_KEYS } = require('./catalog');

const HEADING_MEDIA_TYPES = ['none', 'emoji', 'icon', 'image'];
const HEADING_MEDIA_POSITIONS = ['left', 'right'];

// Allowlist of curated icon keys usable alongside admin-configured headings and
// sub-headings. Must match frontend/src/shared/constants/headingIcons.js.
const EXTRA_HEADING_ICON_KEYS = [
  'sparkles',
  'fire',
  'flame',
  'star',
  'tag',
  'tags',
  'heart',
  'crown',
  'percent',
  'package',
  'calendar',
  'award',
  'trend',
  'sun',
  'moon',
  'leaf',
  'trophy',
  'bell',
  'grid',
  'check',
  'compass',
  'certificate',
  'truck',
  'thumbsUp',
  'cart',
  'medal',
  'om',
  'prayer',
  'ring',
  'ribbon',
  'celebration',
];

const HEADING_ICON_KEYS = [...new Set([...HEADER_CHIP_ICON_KEYS, ...EXTRA_HEADING_ICON_KEYS])];

const isSafeMediaUrl = (value) => {
  const s = String(value || '').trim();
  if (!s) return false;
  return s.startsWith('/') && !s.startsWith('//')
    ? true
    : /^https?:\/\//i.test(s);
};

/**
 * Normalises optional heading media from DB or API requests.
 * Returns `null` when unset (so headings with built-in defaults keep them).
 * Returns `{ type: 'none', ... }` when explicitly cleared by an admin.
 */
const normalizeHeadingMedia = (input) => {
  if (input === null || input === undefined) return null;
  if (typeof input !== 'object') return null;

  const rawType = String(input.type || '').trim().toLowerCase();
  const position = HEADING_MEDIA_POSITIONS.includes(input.position) ? input.position : 'left';
  const emoji = String(input.emoji || '').trim().slice(0, 16);
  const iconKey = HEADING_ICON_KEYS.includes(input.iconKey) ? input.iconKey : null;
  const imageUrl = isSafeMediaUrl(input.imageUrl) ? String(input.imageUrl).trim().slice(0, 2048) : '';

  if (rawType === 'none') {
    return { type: 'none', emoji: '', iconKey: null, imageUrl: '', position };
  }
  if (rawType === 'emoji' && emoji) {
    return { type: 'emoji', emoji, iconKey: null, imageUrl: '', position };
  }
  if (rawType === 'icon' && iconKey) {
    return { type: 'icon', emoji: '', iconKey, imageUrl: '', position };
  }
  if (rawType === 'image' && imageUrl) {
    return { type: 'image', emoji: '', iconKey: null, imageUrl, position };
  }

  // Fallback when type is omitted but a single asset was provided, or incomplete asset.
  if (!rawType) {
    if (imageUrl) return { type: 'image', emoji: '', iconKey: null, imageUrl, position };
    if (emoji) return { type: 'emoji', emoji, iconKey: null, imageUrl: '', position };
    if (iconKey) return { type: 'icon', emoji: '', iconKey, imageUrl: '', position };
  }

  return null;
};

module.exports = {
  HEADING_MEDIA_TYPES,
  HEADING_MEDIA_POSITIONS,
  HEADING_ICON_KEYS,
  normalizeHeadingMedia,
  isSafeMediaUrl,
};

