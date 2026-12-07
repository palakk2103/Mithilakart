import { useEffect } from 'react';

// The phone's status bar (installed app / mobile browser) follows <meta name="theme-color">.
// `base` is the colour of the section being browsed; a page that shows another section's
// look (e.g. the Wishlist viewing the Quick Shop chip) lays its own colour over it.
const FALLBACK = '#3E5A44';
let base = null;
let override = null;

const apply = () => {
  if (typeof document === 'undefined') return;
  let meta = document.querySelector('meta[name="theme-color"]');
  if (!meta) {
    meta = document.createElement('meta');
    meta.setAttribute('name', 'theme-color');
    document.head.appendChild(meta);
  }
  const hex = override || base || FALLBACK;
  if (meta.getAttribute('content') !== hex) meta.setAttribute('content', hex);
};

/** Colour for the current section (null = back to the default). */
export const setBaseStatusBarColor = (hex) => { base = hex || null; apply(); };

/** A page that wears a different section's colour than the one it was opened from. */
export const useStatusBarColor = (hex) => {
  useEffect(() => {
    if (!hex) return undefined;
    override = hex;
    apply();
    return () => {
      if (override === hex) { override = null; apply(); }
    };
  }, [hex]);
};
