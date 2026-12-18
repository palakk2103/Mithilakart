/**
 * Where the "More" categories menu goes: right under the More tab, kept inside the screen.
 * Called when the menu opens and again whenever the page or tab strip scrolls, so the menu stays
 * attached to the tab and never needs to close by itself.
 */
export const moreMenuPosition = (button, menuWidth = 220, margin = 12) => {
  const rect = button.getBoundingClientRect();
  const left = Math.min(Math.max(rect.right - menuWidth, margin), window.innerWidth - menuWidth - margin);
  return { top: rect.bottom + 8, left };
};

/** Same position object when nothing moved, so scrolling does not re-render needlessly. */
export const samePosition = (a, b) => a.top === b.top && a.left === b.left;
