/**
 * Public storefront settings the admin controls (support email, helpline,
 * tab theme). Loaded once by <PublicConfigLoader/>; screens read it with
 * usePublicConfig() so admin edits show without a rebuild.
 */
import { useEffect, useSyncExternalStore } from 'react';
import { customerApi } from '../api/client';
import { clearPublicCacheFor } from '../api/publicCache';
import { applyCachedTabThemes, applyTabThemes } from '../theme/tabThemes';

const CACHE_KEY = 'mk_public_config';
const REFRESH_AFTER_MS = 2 * 60 * 1000;

function readCache() {
  try {
    const cached = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
    if (cached && cached.shopStatus && cached.__savedAt) {
      // A saved open/closed answer is only good until its scheduled change (e.g. midnight); after that it
      // is unknown, so it is dropped rather than shown wrong until the fresh config arrives.
      const age = Date.now() - cached.__savedAt;
      const fresh = {};
      Object.entries(cached.shopStatus).forEach(([tab, st]) => {
        if (!(Number.isFinite(st?.changesInMs) && age >= st.changesInMs)) fresh[tab] = st;
      });
      cached.shopStatus = fresh;
    }
    return cached;
  } catch {
    return null;
  }
}

let config = readCache();
let lastFetch = 0;
let flipTimer = null;
let flipAt = 0; // when (this phone's clock) the shop open/closed answer is due to change
const listeners = new Set();

/**
 * The server says how long until a section opens/closes (shopStatus[tab].changesInMs). Re-check just after
 * that moment, so a screen left open at midnight locks (and at opening time unlocks) without a reload.
 */
function scheduleShopStatusRefresh(data) {
  clearTimeout(flipTimer);
  flipAt = 0;
  const waits = Object.values(data?.shopStatus || {}).map((s) => s?.changesInMs).filter((n) => Number.isFinite(n) && n > 0);
  if (!waits.length) return;
  // Just after the change; never sooner than 3s, so a bad value can never turn into a request loop.
  const wait = Math.max(Math.min(...waits) + 1500, 3000);
  flipAt = Date.now() + wait;
  // setTimeout cannot take more than ~24.8 days; the real waits are under a day.
  flipTimer = setTimeout(() => refreshPublicConfig({ force: true }), Math.min(wait, 2147483647));
}

/** Coming back to the app / tab after the change moment passed (timers sleep in the background). */
export function refreshPublicConfigIfShopStatusDue() {
  if (flipAt && Date.now() >= flipAt) return refreshPublicConfig({ force: true });
  return refreshPublicConfig();
}

// Before the first render: returning visitors see the admin theme immediately.
applyCachedTabThemes();

let inflight = null;

export function refreshPublicConfig({ force = false } = {}) {
  if (inflight) return inflight; // two refreshes at the same moment (e.g. StrictMode) share one request
  if (!force && Date.now() - lastFetch < REFRESH_AFTER_MS) return Promise.resolve(config);
  inflight = loadPublicConfig(force).finally(() => { inflight = null; });
  return inflight;
}

async function loadPublicConfig(force) {
  lastFetch = Date.now();
  // A forced refresh must reach the server: the 45s public cache would otherwise hand back the answer from
  // just before an admin edit or just before the shop closed/opened.
  if (force) clearPublicCacheFor('/storefront/config');
  try {
    const data = await customerApi.get('/storefront/config');
    if (!data) return config;
    config = data;
    try { localStorage.setItem(CACHE_KEY, JSON.stringify({ ...data, __savedAt: Date.now() })); } catch { /* ignore */ }
    applyTabThemes(data.tabThemes || null);
    scheduleShopStatusRefresh(data);
    listeners.forEach((fn) => fn());
  } catch {
    // offline / API down: keep the last known settings. If a scheduled shop-hours check was missed, try again soon.
    if (flipAt && Date.now() >= flipAt) {
      clearTimeout(flipTimer);
      flipTimer = setTimeout(() => refreshPublicConfig({ force: true }), 30000);
    }
  }
  return config;
}

const subscribe = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
const snapshot = () => config;

export function usePublicConfig() {
  return useSyncExternalStore(subscribe, snapshot, snapshot) || {};
}

/** Support contact with the original values as fallback. */
export function useSupportContact() {
  const cfg = usePublicConfig();
  return {
    email: cfg.supportEmail || 'support@mithilakart.com',
    phone: cfg.helpline || '+91 1800-123-4567',
  };
}

// The app's original icons: shown until the server's answer (the admin's list, Settings > Social Links) arrives.
const SOCIAL_LINKS = [
  { platform: 'facebook', url: 'https://www.facebook.com/mithilakart' },
  { platform: 'youtube', url: 'https://www.youtube.com/@mithilakart' },
  { platform: 'instagram', url: 'https://www.instagram.com/mithilakart' },
  { platform: 'x', url: 'https://x.com' },
  { platform: 'whatsapp', url: '' },
];

/** The social icons to show, in order. A list saved by an older app version is skipped until the next fetch. */
export function useSocialLinks() {
  const cfg = usePublicConfig();
  return Array.isArray(cfg.socialLinks) ? cfg.socialLinks : SOCIAL_LINKS;
}

// Shown until the server's answer (the admin's words, Settings > Sold Out & Notify) arrives.
const STOCK_ALERT = {
  soldOutText: 'Sold Out',
  buttonText: 'Notify Me',
  alertOnText: 'Alert On!',
  message: 'We will notify once stock is available',
};

/** Wording of a sold-out product and its "Notify Me" button. */
export function useStockAlertText() {
  const cfg = usePublicConfig();
  return { ...STOCK_ALERT, ...cfg.stockAlert };
}

/** The flash screens (Admin > Banner Manager > Flash Screens), or null until the server's answer arrives. */
export function useFlashScreens() {
  return usePublicConfig().flashScreens || null;
}

/**
 * Support WhatsApp number the admin set in Settings, as digits with country code ("919876500000"),
 * or '' when none is set. Pass `fallback` for places that must keep working before the admin sets one.
 */
export function useSupportWhatsapp(fallback = '') {
  const cfg = usePublicConfig();
  const digits = String(cfg.supportWhatsapp || '').replace(/\D/g, '');
  return digits || String(fallback || '').replace(/\D/g, '');
}

/** wa.me chat link for a number from useSupportWhatsapp (optionally with a ready-typed message). */
export function whatsappLink(number, text = '') {
  const digits = String(number || '').replace(/\D/g, '');
  if (!digits) return '';
  return `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
}

/** Mount once near the app root. */
export function PublicConfigLoader() {
  useEffect(() => {
    refreshPublicConfig({ force: true });
    const onFocus = () => refreshPublicConfigIfShopStatusDue();
    const onVisible = () => { if (document.visibilityState === 'visible') refreshPublicConfigIfShopStatusDue(); };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);
  return null;
}
