// Navigation helpers for the MithilaKart category landing pages.

/** Opens a main category's landing page (which falls back to the product listing when none is configured). */
export const openMithilaCategory = (navigate, { id, name }) => {
  if (!id) return;
  try {
    localStorage.setItem('isMithilakFlow', 'true');
    localStorage.setItem('isQuickShopFlow', 'false');
  } catch { /* storage may be unavailable */ }
  navigate(`/mithilak/c/${id}`, { state: { category: name, categoryId: id } });
};

/** Opens a Mithilakart main category's Amazon-style landing page (/c/:categoryId). */
export const openMithilakartCategory = (navigate, { id, name }) => {
  if (!id) return;
  try {
    localStorage.setItem('isMithilakFlow', 'false');
    localStorage.setItem('isQuickShopFlow', 'false');
    localStorage.setItem('isFreshGroceryFlow', 'false');
  } catch { /* storage may be unavailable */ }
  navigate(`/c/${id}`, { state: { category: name, categoryId: id } });
};

/** Opens a subcategory's product listing — the existing listing page, unchanged. */
export const openMithilaListing = (navigate, { id, name }, options = {}) => {
  try {
    localStorage.setItem('isMithilakFlow', 'true');
    localStorage.setItem('isQuickShopFlow', 'false');
  } catch { /* storage may be unavailable */ }
  const { state: extraState, ...rest } = options;
  navigate('/mithilak/category', { ...rest, state: { category: name, categoryId: id, ...(extraState || {}) } });
};

const QUICK_BASE = { quickshop: '/quick-shop', freshgrocery: '/fresh-grocery' };

/** Quick Shop / Fresh & Groceries: a main category opens its own landing page. */
export const openQuickCategory = (navigate, { flow, id, name }) => {
  if (!id) return;
  navigate(`${QUICK_BASE[flow] || '/quick-shop'}/c/${id}`, { state: { category: name, categoryId: String(id) } });
};

/** A subcategory opens the scrollable child-category listing. */
export const openQuickListing = (navigate, { flow, id, name }) => {
  // isSubcategory: the sidebar shows the main category's sub-categories with this one selected.
  navigate(`${QUICK_BASE[flow] || '/quick-shop'}/category`, { state: { category: name, categoryId: id ? String(id) : null, isSubcategory: true } });
};

const norm = (v) => String(v || '').trim().toLowerCase();

/** A header chip links to a category by id when admin set one, otherwise by matching its label. */
export const resolveChipCategory = (chip, categories = []) => {
  const label = norm(chip?.rawLabel || chip?.label);
  const byLabel = label && categories.find((c) => norm(c.name) === label);
  if (chip?.categoryId) {
    const id = String(chip.categoryId);
    // A chip can carry a stale/removed category id (the landing would 404). When the live
    // category list does not contain it but a category with the same label exists, use that.
    const known = categories.some((c) => String(c.id) === id);
    if (!known && byLabel) return { id: String(byLabel.id), name: byLabel.name };
    return { id, name: chip.rawLabel || chip.label };
  }
  return byLabel ? { id: String(byLabel.id), name: byLabel.name } : null;
};

/**
 * Opens the shared Categories explorer (same screen as the bottom Category icon)
 * with the given category pre-selected. `flow` is the tab: mithilakart | quickshop |
 * freshgrocery | mithilak.
 */
export const openCategoryExplorer = (navigate, { flow, id, name }, options = {}) => {
  navigate(`/categories?flow=${flow}`, { ...options, state: { flow, categoryId: id ? String(id) : null, category: name } });
};
