/**
 * Admin-set decorative frame behind every product card, one per storefront section.
 *
 * `productCardFrames` platform setting: { <section>: { enabled, imageUrl, fit, padTop, padSide, padBottom } }
 * for the four sections
 *   mithilakart · mithilak · quickshop · freshgrocery
 * The frame is a picture (best a 3:4 portrait) that becomes the card's background; the product
 * photo, name and price sit inside it. A section with no frame (or switched off) keeps the normal card.
 */
const { IMAGE_URL_RE } = require('./shoppingListPdf');

const FRAME_SECTIONS = ['mithilakart', 'mithilak', 'quickshop', 'freshgrocery'];
const MAX_IMAGE_URL = 500;

// How the picture sits on the card: smart = ornaments keep their shape, only the plain middle stretches;
// stretch = whole picture fills the card; cover = picture fills the card, edges may be cropped.
const FITS = ['smart', 'stretch', 'cover'];
// Clear space kept inside the frame, as a % of the card's width.
const PAD_LIMITS = { padTop: [0, 45], padSide: [0, 30], padBottom: [0, 45] };
const PAD_DEFAULTS = { padTop: 19, padSide: 10, padBottom: 17 };
const FRAME_DEFAULTS = { enabled: false, imageUrl: '', fit: 'smart', ...PAD_DEFAULTS };

const cleanPad = (v, key) => {
  const [min, max] = PAD_LIMITS[key];
  return typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v * 10) / 10)) : PAD_DEFAULTS[key];
};

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
const cleanUrl = (v) => {
  const url = typeof v === 'string' ? v.trim() : '';
  return url && url.length <= MAX_IMAGE_URL && IMAGE_URL_RE.test(url) ? url : '';
};

const DEFAULT_PRODUCT_CARD_FRAMES = Object.fromEntries(FRAME_SECTIONS.map((k) => [k, { ...FRAME_DEFAULTS }]));

/** Saved setting -> complete, safe value. A frame without a usable image is never "enabled". */
function normalizeProductCardFrames(saved) {
  const src = isObj(saved) ? saved : {};
  const out = {};
  FRAME_SECTIONS.forEach((k) => {
    const f = isObj(src[k]) ? src[k] : {};
    const imageUrl = cleanUrl(f.imageUrl);
    out[k] = {
      enabled: Boolean(imageUrl) && f.enabled !== false,
      imageUrl,
      fit: FITS.includes(f.fit) ? f.fit : 'smart',
      padTop: cleanPad(f.padTop, 'padTop'),
      padSide: cleanPad(f.padSide, 'padSide'),
      padBottom: cleanPad(f.padBottom, 'padBottom'),
    };
  });
  return out;
}

module.exports = { FRAME_SECTIONS, MAX_IMAGE_URL, FITS, PAD_LIMITS, PAD_DEFAULTS, FRAME_DEFAULTS, DEFAULT_PRODUCT_CARD_FRAMES, normalizeProductCardFrames, cleanUrl };
