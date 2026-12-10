/**
 * Admin-editable look of the Purohit "pandit card" (the poster shown for every pandit).
 *
 * Shape of the `purohitCard` platform setting:
 *   texts         – lines printed on every card (verified badge, availability, qualifications
 *                   heading, footer, price label)
 *   templateImage – default card artwork ('' = the built-in template); /uploads/… or https://…
 *   verified      – the "Verified Purohit" pill: show, background / border / text / tick colour
 *   badge         – the ritual badge at the top right: colour of its two lines, size
 *   name          – the pandit name on the ribbon: colour, size
 *   designation   – the line under the name: colour
 *
 * The defaults reproduce the card the storefront shipped with, so nothing changes until an
 * admin saves. Anything missing or invalid falls back to its default.
 */
const { IMAGE_URL_RE } = require('./shoppingListPdf');

const SIZES = ['small', 'normal', 'large'];
const COLOR_RE = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;
const MAX_TEXT = 60;
const MAX_FOOTER = 80;
const MAX_IMAGE_URL = 500;

const DEFAULT_PUROHIT_CARD = {
  texts: {
    verified: 'Verified Purohit',
    available: 'Available for Puja Services',
    unavailable: 'Currently not available',
    qualifications: 'Qualifications',
    footer: 'Book Your Puja with Trusted Mithila Purohit',
    priceLabel: 'Dakshina',
  },
  templateImage: '',
  verified: { show: true, tick: true, bg: '#D5EEB4', border: '#8BC34A', text: '#1B5E20', tickBg: '#2E7D32' },
  badge: { line1Color: '#FFFFFF', line2Color: '#FFE14D', size: 'normal' },
  name: { color: '#FFFFFF', size: 'normal' },
  designation: { color: '#4A0D0D' },
};

const TEXT_MAX = { verified: MAX_TEXT, available: MAX_TEXT, unavailable: MAX_TEXT, qualifications: MAX_TEXT, footer: MAX_FOOTER, priceLabel: 30 };

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
const plain = (v, max) => (typeof v === 'string' ? v.replace(/[<>]/g, '').trim().slice(0, max) : null);
const color = (v, fallback) => (typeof v === 'string' && COLOR_RE.test(v.trim()) ? v.trim() : fallback);
const size = (v, fallback) => (SIZES.includes(v) ? v : fallback);
const flag = (v, fallback) => (typeof v === 'boolean' ? v : fallback);

/** Saved setting -> complete, safe card style. */
function normalizePurohitCard(saved) {
  const src = isObj(saved) ? saved : {};
  const D = DEFAULT_PUROHIT_CARD;
  const texts = {};
  Object.keys(D.texts).forEach((k) => {
    const t = plain(isObj(src.texts) ? src.texts[k] : null, TEXT_MAX[k]);
    texts[k] = t || D.texts[k];
  });
  const url = typeof src.templateImage === 'string' ? src.templateImage.trim() : '';
  const v = isObj(src.verified) ? src.verified : {};
  const b = isObj(src.badge) ? src.badge : {};
  const n = isObj(src.name) ? src.name : {};
  const d = isObj(src.designation) ? src.designation : {};
  return {
    texts,
    templateImage: url && url.length <= MAX_IMAGE_URL && IMAGE_URL_RE.test(url) ? url : '',
    verified: {
      show: flag(v.show, D.verified.show),
      tick: flag(v.tick, D.verified.tick),
      bg: color(v.bg, D.verified.bg),
      border: color(v.border, D.verified.border),
      text: color(v.text, D.verified.text),
      tickBg: color(v.tickBg, D.verified.tickBg),
    },
    badge: { line1Color: color(b.line1Color, D.badge.line1Color), line2Color: color(b.line2Color, D.badge.line2Color), size: size(b.size, D.badge.size) },
    name: { color: color(n.color, D.name.color), size: size(n.size, D.name.size) },
    designation: { color: color(d.color, D.designation.color) },
  };
}

module.exports = { SIZES, COLOR_RE, TEXT_MAX, MAX_IMAGE_URL, DEFAULT_PUROHIT_CARD, normalizePurohitCard };
