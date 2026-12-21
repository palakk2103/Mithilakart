import { useEffect } from 'react';

// The phone's status bar (installed app / mobile browser) follows <meta name="theme-color">.
// `base` is the colour of the section being browsed; a page that shows another section's
// look (e.g. the Wishlist viewing the Quick Shop chip) lays its own colour over it.
const FALLBACK = '#3E5A44';
let base = null;
let override = null;
let pending = false;

// iPhones (iOS 26 Safari, installed web apps) do not always follow <meta name="theme-color"> changes:
// they look at what is painted at the very top edge instead and, with only a sticky header there, fall
// back to the page background (cream) - which is why the bar never matched the section colour.
// A thin fixed strip in the section colour at the top edge gives them the right colour to pick up.
const STRIP_ID = 'status-bar-strip';
const paintStrip = (hex, show) => {
  let strip = document.getElementById(STRIP_ID);
  if (!show) { if (strip) strip.style.display = 'none'; return; }
  if (!strip) {
    strip = document.createElement('div');
    strip.id = STRIP_ID;
    strip.setAttribute('aria-hidden', 'true');
    strip.style.cssText = 'position:fixed;top:0;left:0;right:0;height:3px;z-index:2147483000;pointer-events:none;';
    document.body.appendChild(strip);
  }
  strip.style.display = 'block';
  strip.style.backgroundColor = hex;
};

const write = () => {
  pending = false;
  if (typeof document === 'undefined') return;
  const hex = override || base || FALLBACK;
  if (document.body) paintStrip(hex, !!(override || base));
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
