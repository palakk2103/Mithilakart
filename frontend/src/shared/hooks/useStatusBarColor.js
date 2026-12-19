import { useEffect } from 'react';

// The phone's status bar (installed app / mobile browser) follows <meta name="theme-color">.
// `base` is the colour of the section being browsed; a page that shows another section's
// look (e.g. the Wishlist viewing the Quick Shop chip) lays its own colour over it.
const FALLBACK = '#3E5A44';
let base = null;
let override = null;
let pending = false;

const write = () => {
  pending = false;
  if (typeof document === 'undefined') return;
  const hex = override || base || FALLBACK;
  const existing = Array.from(document.querySelectorAll('meta[name="theme-color"]'));
  if (existing.length === 1 && existing[0].getAttribute('content') === hex) return;
  // Mobile Chrome often keeps the old bar colour when only the attribute of an existing tag is edited
  // after the page has loaded (the bar stayed on the first section's colour while the header changed).
  // A freshly inserted tag is always picked up, so the tag is replaced rather than edited.
  const meta = document.createElement('meta');
  meta.setAttribute('name', 'theme-color');
  meta.setAttribute('content', hex);
  existing.forEach((m) => m.remove());
  document.head.appendChild(meta);
};

// Several updates in one go (a page leaving while the next one starts, a chip changing) must reach the
// phone as ONE colour change: Android wrappers only honour the first of a quick burst, which left the
// bar on the in-between colour instead of the final one.
const schedule = () => {
  if (pending) return;
  pending = true;
  Promise.resolve().then(write);
};

/** Colour for the current section (null = back to the default). */
export const setBaseStatusBarColor = (hex) => { base = hex || null; schedule(); };

/** A page that wears a different section's colour than the one it was opened from. */
export const useStatusBarColor = (hex) => {
  // Changing colour only swaps the value; nothing resets in between.
  useEffect(() => {
    if (!hex) return;
    override = hex;
    schedule();
  }, [hex]);
  // Leaving the page hands the bar back to the section colour.
  useEffect(() => () => { override = null; schedule(); }, []);
};
