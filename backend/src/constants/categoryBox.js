/**
 * Admin-set look of the "Shop by Category" box on a category page, one per storefront section.
 *
 * `categoryBox` platform setting: { <section>: { enabled, bgColor, radius, padding, margin, layout, childLayout } }
 * for the four sections
 *   mithilakart · mithilak · quickshop · freshgrocery
 * An empty bgColor means "a light tint of that section's theme colour". Switched off = no box,
 * the heading and tiles sit straight on the page.
 * `layout` is how the sub-category tiles are shown: 'scroll' (one row, swipe sideways), 'grid'
 * (all of them on the page) or '' (each page keeps its own design). `childLayout` is the same choice
 * for the collections row under a sub-category (Men's Wear -> Jeans); '' follows `layout`.
 */
const BOX_SECTIONS = ['mithilakart', 'mithilak', 'quickshop', 'freshgrocery'];
const COLOR_RE = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;
// Pixels.
const BOX_LIMITS = { radius: [0, 32], padding: [0, 32], margin: [0, 32] };
const BOX_LAYOUTS = ['', 'scroll', 'grid'];
const BOX_DEFAULTS = { enabled: true, bgColor: '', radius: 20, padding: 12, margin: 0, layout: '', childLayout: '' };

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);

const DEFAULT_CATEGORY_BOX = Object.fromEntries(BOX_SECTIONS.map((k) => [k, { ...BOX_DEFAULTS }]));

/** Saved setting -> complete, safe value. */
function normalizeCategoryBox(saved) {
  const src = isObj(saved) ? saved : {};
  const out = {};
  BOX_SECTIONS.forEach((k) => {
    const b = isObj(src[k]) ? src[k] : {};
    const box = {
      enabled: b.enabled !== false,
      bgColor: typeof b.bgColor === 'string' && COLOR_RE.test(b.bgColor) ? b.bgColor : '',
      layout: BOX_LAYOUTS.includes(b.layout) ? b.layout : '',
      childLayout: BOX_LAYOUTS.includes(b.childLayout) ? b.childLayout : '',
    };
    Object.entries(BOX_LIMITS).forEach(([key, [min, max]]) => {
      const v = b[key];
      box[key] = typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : BOX_DEFAULTS[key];
    });
    out[k] = box;
  });
  return out;
}

module.exports = { BOX_SECTIONS, COLOR_RE, BOX_LIMITS, BOX_LAYOUTS, BOX_DEFAULTS, DEFAULT_CATEGORY_BOX, normalizeCategoryBox };
