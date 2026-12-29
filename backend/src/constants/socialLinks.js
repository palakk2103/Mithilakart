/**
 * The social icons at the bottom of the app (Settings > Social Links): a list the admin can add to, remove from and
 * switch on or off. WhatsApp has no address of its own: it opens a chat on the support WhatsApp number. 'other' is any
 * other site, with its own name. An icon with an empty address stays hidden.
 */
const SOCIAL_PLATFORMS = ['facebook', 'youtube', 'instagram', 'x', 'whatsapp', 'telegram', 'linkedin', 'pinterest', 'snapchat', 'threads', 'other'];
const MAX_SOCIAL_LINKS = 12;
const SOCIAL_NAME_MAX = 20;

const DEFAULT_SOCIAL_LINKS = [
  { platform: 'facebook', url: 'https://www.facebook.com/mithilakart', enabled: true },
  { platform: 'youtube', url: 'https://www.youtube.com/@mithilakart', enabled: true },
  { platform: 'instagram', url: 'https://www.instagram.com/mithilakart', enabled: true },
  { platform: 'x', url: 'https://x.com', enabled: true },
  { platform: 'whatsapp', url: '', enabled: true },
];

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

const nameOf = (entry) => (typeof entry.label === 'string' ? entry.label.trim() : '');

/** One row in its stored shape. */
const toRow = (entry, url) => ({
  platform: entry.platform,
  url: entry.platform === 'whatsapp' ? '' : url,
  enabled: entry.enabled !== false,
  ...(entry.platform === 'other' ? { label: nameOf(entry) } : {}),
});

/** Why a list sent by the admin cannot be saved, or '' when it can. */
const socialLinksError = (list) => {
  if (!Array.isArray(list)) return 'socialLinks must be a list';
  if (list.length > MAX_SOCIAL_LINKS) return `At most ${MAX_SOCIAL_LINKS} social links can be added`;
  const seen = new Set();
  for (const entry of list) {
    if (!entry || !SOCIAL_PLATFORMS.includes(entry.platform)) return `Unknown social platform: ${String(entry?.platform).slice(0, 40)}`;
    const { platform } = entry;
    if (platform !== 'other') {
      if (seen.has(platform)) return `${platform} is added twice`;
      seen.add(platform);
    } else if (!nameOf(entry) || nameOf(entry).length > SOCIAL_NAME_MAX || /[<>]/.test(nameOf(entry))) {
      return `Give your own platform a name of 1 to ${SOCIAL_NAME_MAX} characters`;
    }
    if (platform !== 'whatsapp' && normalizeSocialLink(entry.url) === null) {
      return `The ${platform === 'other' ? nameOf(entry) : platform} link must be a web address, for example https://www.example.com/yourpage`;
    }
  }
  return '';
};

/** A list that passed socialLinksError, as it is saved. */
const cleanSocialLinks = (list) => list.map((entry) => toRow(entry, normalizeSocialLink(entry.url) || ''));

/**
 * The saved value as a list. Older saves were { facebook: url, youtube: url, … }; those keep their addresses.
 * Nothing saved, or something unreadable, gives the app's original icons.
 */
const readSocialLinks = (saved) => {
  if (Array.isArray(saved)) {
    const seen = new Set();
    return saved
      .filter((e) => e && SOCIAL_PLATFORMS.includes(e.platform) && (e.platform === 'other' ? nameOf(e) : !seen.has(e.platform) && seen.add(e.platform)))
      .slice(0, MAX_SOCIAL_LINKS)
      .map((e) => toRow(e, normalizeSocialLink(e.url) || ''));
  }
  const old = saved && typeof saved === 'object' ? saved : {};
  return DEFAULT_SOCIAL_LINKS.map((entry) => {
    const link = entry.platform in old ? normalizeSocialLink(old[entry.platform]) : null;
    return { ...entry, url: link === null ? entry.url : link };
  });
};

/** What the storefront gets: only the icons to draw, in the admin's order. */
const publicSocialLinks = (saved) => readSocialLinks(saved)
  .filter((e) => e.enabled && (e.platform === 'whatsapp' || e.url))
  .map(({ platform, url, label }) => ({ platform, url, ...(label ? { label } : {}) }));

module.exports = {
  SOCIAL_PLATFORMS, MAX_SOCIAL_LINKS, SOCIAL_NAME_MAX, DEFAULT_SOCIAL_LINKS,
  normalizeSocialLink, socialLinksError, cleanSocialLinks, readSocialLinks, publicSocialLinks,
};
