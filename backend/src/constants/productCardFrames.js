/**
 * Admin-set decorative frame behind every product card, one per storefront section.
 *
 * `productCardFrames` platform setting: { <section>: { enabled, imageUrl } } for the four sections
 *   mithilakart · mithilak · quickshop · freshgrocery
 * The frame is a picture (best a 3:4 portrait) that becomes the card's background; the product
 * photo, name and price sit inside it. A section with no frame (or switched off) keeps the normal card.
 */
const { IMAGE_URL_RE } = require('./shoppingListPdf');

const FRAME_SECTIONS = ['mithilakart', 'mithilak', 'quickshop', 'freshgrocery'];
const MAX_IMAGE_URL = 500;

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
const cleanUrl = (v) => {
  const url = typeof v === 'string' ? v.trim() : '';
  return url && url.length <= MAX_IMAGE_URL && IMAGE_URL_RE.test(url) ? url : '';
};

const DEFAULT_PRODUCT_CARD_FRAMES = Object.fromEntries(FRAME_SECTIONS.map((k) => [k, { enabled: false, imageUrl: '' }]));

/** Saved setting -> complete, safe value. A frame without a usable image is never "enabled". */
function normalizeProductCardFrames(saved) {
  const src = isObj(saved) ? saved : {};
  const out = {};
  FRAME_SECTIONS.forEach((k) => {
    const f = isObj(src[k]) ? src[k] : {};
    const imageUrl = cleanUrl(f.imageUrl);
    out[k] = { enabled: Boolean(imageUrl) && f.enabled !== false, imageUrl };
  });
  return out;
}

module.exports = { FRAME_SECTIONS, MAX_IMAGE_URL, DEFAULT_PRODUCT_CARD_FRAMES, normalizeProductCardFrames, cleanUrl };
