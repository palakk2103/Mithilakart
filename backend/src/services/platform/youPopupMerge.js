const { YOU_POPUP_ITEMS, YOU_POPUP_EXTRA_ITEMS, YOU_POPUP_LABEL_MAX, YOU_POPUP_MAX_ITEMS, defaultYouPopupItems } = require('../../constants/youPopup');

/**
 * Merges a stored (possibly missing/partial/corrupt) config over the registry.
 * Unknown IDs are dropped; a missing fixed item falls back to its default; added
 * items appear only when stored, up to the maximum. Result is sorted by order.
 */
function mergeYouPopupItems(stored) {
  const defaults = defaultYouPopupItems();
  if (!Array.isArray(stored)) return defaults;
  const byId = new Map();
  stored.forEach((s) => { if (s && typeof s.id === 'string') byId.set(s.id, s); });
  const added = YOU_POPUP_EXTRA_ITEMS.filter((reg) => byId.has(reg.id))
    .slice(0, YOU_POPUP_MAX_ITEMS - YOU_POPUP_ITEMS.length);
  const merged = [...YOU_POPUP_ITEMS, ...added].map((reg, idx) => {
    const s = byId.get(reg.id);
    if (!s) return { ...defaults[idx], order: 1000 + idx };
    const label = typeof s.label === 'string' ? s.label.trim() : '';
    return {
      id: reg.id,
      label: label && label.length <= YOU_POPUP_LABEL_MAX ? label : reg.label,
      enabled: s.enabled !== false,
      order: Number.isInteger(s.order) ? s.order : idx + 1,
    };
  });
  return merged.sort((a, b) => a.order - b.order);
}

module.exports = { mergeYouPopupItems };
