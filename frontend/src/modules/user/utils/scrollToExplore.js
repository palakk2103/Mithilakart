/**
 * Smoothly scrolls so an "Explore All Categories" block starts just under the sticky header,
 * with a little room above its heading — so the customer sees where the categories begin.
 * (Plain scrollIntoView puts the block at the very top of the window, behind the sticky header.)
 */
const GAP = 16; // px of space between the sticky header and the heading

/**
 * Bottom edge of whatever is pinned to the top of the window (mobile header, desktop header…);
 * 0 when nothing is. Found by looking at what sits at the top-centre of the screen, so it does
 * not depend on the header's tag or class names.
 */
const pinnedHeaderBottom = () => {
  let bottom = 0;
  document.elementsFromPoint(Math.round(window.innerWidth / 2), 2).forEach((node) => {
    for (let el = node; el && el !== document.documentElement; el = el.parentElement) {
      const { position } = getComputedStyle(el);
      if (position !== 'sticky' && position !== 'fixed') continue;
      const r = el.getBoundingClientRect();
      // Ignore full-screen layers (modals, overlays): only a bar at the very top counts.
      if (r.top <= 1 && r.height > 0 && r.height < window.innerHeight * 0.5) bottom = Math.max(bottom, r.bottom);
      break;
    }
  });
  return bottom;
};

export const scrollToExplore = (target) => {
  const el = typeof target === 'string' ? document.getElementById(target) : target;
  if (!el) return false;
  const anchor = el.querySelector('h2') || el;
  const top = anchor.getBoundingClientRect().top + window.scrollY - pinnedHeaderBottom() - GAP;
  window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
  return true;
};
