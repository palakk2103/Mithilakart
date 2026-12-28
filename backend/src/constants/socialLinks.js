/**
 * The social icons at the bottom of the app (Settings > Social Links). WhatsApp is not here: its icon opens a chat
 * on the support WhatsApp number. An empty link hides that icon; until the admin saves, the app's original links show.
 */
const DEFAULT_SOCIAL_LINKS = {
  facebook: 'https://www.facebook.com/mithilakart',
  youtube: 'https://www.youtube.com/@mithilakart',
  instagram: 'https://www.instagram.com/mithilakart',
  x: 'https://x.com',
};

/** '' (hide) | the web address, with https:// added when left out | null when it is not a web address. */
const normalizeSocialLink = (raw) => {
  if (raw === undefined || raw === null) return '';
  if (typeof raw !== 'string') return null;
  const text = raw.trim();
  if (!text) return '';
  if (text.length > 300 || /[\s<>"']/.test(text)) return null;
  try {
    const full = /^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`;
    const url = new URL(full);
    const web = url.protocol === 'https:' || url.protocol === 'http:';
    return web && /^[^.]+(\.[^.]+)+$/.test(url.hostname) && !url.username ? full : null;
  } catch {
    return null;
  }
};

/** What the storefront gets: every icon's link, the original one where nothing valid was saved. */
const normalizeSocialLinks = (saved) => Object.fromEntries(Object.entries(DEFAULT_SOCIAL_LINKS).map(([key, fallback]) => {
  const link = saved && typeof saved === 'object' && key in saved ? normalizeSocialLink(saved[key]) : null;
  return [key, link === null ? fallback : link];
}));

module.exports = { DEFAULT_SOCIAL_LINKS, normalizeSocialLink, normalizeSocialLinks };
