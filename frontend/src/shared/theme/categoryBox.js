/**
 * Look of the "Shop by Category" box, per storefront section. The admin edits it in
 * Category Landing; same defaults and limits as backend/src/constants/categoryBox.js.
 */
export const BOX_DEFAULTS = { enabled: true, bgColor: '', radius: 20, padding: 12, margin: 0, layout: '', childLayout: '' };
// '' keeps each page's own design.
export const BOX_LAYOUTS = ['', 'scroll', 'grid'];
export const BOX_LIMITS = { radius: [0, 32], padding: [0, 32], margin: [0, 32] };

/** Admin tab id (Category Landing) -> storefront section key. */
export const TAB_SECTION = { mithilakart: 'mithilakart', mithilak: 'mithilak', quick_shop: 'quickshop', groceries_fresh: 'freshgrocery' };

// Theme colour of each section (follows Admin → Tab Themes).
const ACCENT = {
  mithilakart: 'var(--mk-primary,#65B842)',
  mithilak: 'var(--ml-primary,#207C8A)',
  quickshop: 'var(--qs-primary,#F26522)',
  freshgrocery: 'var(--fg-primary,#D9A21B)',
};

const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;
const CATEGORY_ID = /^[0-9a-f]{24}$/i;

/** Per main category choices: { <categoryId>: { layout?, childLayout? } }, empty entries dropped. */
export const normalizeOverrides = (saved) => {
  const out = {};
  Object.entries(saved && typeof saved === 'object' ? saved : {}).forEach(([id, value]) => {
    if (!CATEGORY_ID.test(id) || !value) return;
    const picked = Object.fromEntries(['layout', 'childLayout']
      .filter((k) => value[k] && BOX_LAYOUTS.includes(value[k]))
      .map((k) => [k, value[k]]));
    if (Object.keys(picked).length) out[id] = picked;
  });
  return out;
};

export const normalizeBox = (saved) => {
  const b = saved && typeof saved === 'object' ? saved : {};
  const out = {
    enabled: b.enabled !== false,
    bgColor: HEX.test(b.bgColor || '') ? b.bgColor : '',
    layout: BOX_LAYOUTS.includes(b.layout) ? b.layout : '',
    childLayout: BOX_LAYOUTS.includes(b.childLayout) ? b.childLayout : '',
  };
  Object.entries(BOX_LIMITS).forEach(([key, [min, max]]) => {
    out[key] = typeof b[key] === 'number' && Number.isFinite(b[key]) ? Math.min(max, Math.max(min, Math.round(b[key]))) : BOX_DEFAULTS[key];
  });
  // Kept here so that saving the box design never throws the per-category choices away.
  const categories = normalizeOverrides(b.categories);
  if (Object.keys(categories).length) out.categories = categories;
  return out;
};

/** Inline style of the box; undefined when the admin switched it off. */
export const categoryBoxStyle = (section, saved) => {
  const box = normalizeBox(saved);
  if (!box.enabled) return undefined;
  const accent = ACCENT[section] || ACCENT.mithilakart;
  return {
    background: box.bgColor || `color-mix(in srgb, ${accent} 8%, white)`,
    border: `1px solid color-mix(in srgb, ${accent} 15%, transparent)`,
    borderRadius: box.radius,
    padding: box.padding,
    margin: box.margin,
  };
};
