/**
 * Flash screens (Admin > Banner Manager > Flash Screens).
 *
 * `tabs`  – one banner per storefront section, shown between the header and the main categories of that section.
 *           `shape` is one of the shapes the other banners offer; '' keeps the picture's own shape.
 * `intro` – what plays when the app is opened: the Mithilakart banner full screen for a few seconds, then a
 *           promo video that cannot be closed until `skipAfterSeconds`, after which the banner settles into its place.
 */
const { BANNER_ASPECT_RATIOS } = require('./catalog');

const FLASH_TABS = ['mithilakart', 'mithilak', 'quick_shop', 'groceries_fresh'];

const FLASH_REPEAT = ['launch', 'daily'];

const FLASH_LIMITS = {
  bannerSeconds: { min: 1, max: 10 },
  skipAfterSeconds: { min: 0, max: 180 },
  heading: 40,
  url: 500,
};

// Shipped with the storefront (frontend/public/flash), used until the admin uploads another one.
const DEFAULT_BANNER = Object.freeze({
  enabled: true,
  imageUrl: '/flash/coming-soon.jpg',
  width: 1875,
  height: 701,
  shape: '',
  heading: '',
  linkUrl: '',
});

const DEFAULT_INTRO = Object.freeze({
  enabled: true,
  bannerSeconds: 3,
  videoUrl: '',
  skipAfterSeconds: 35,
  repeat: 'launch',
});

const DEFAULT_FLASH_SCREENS = {
  intro: { ...DEFAULT_INTRO },
  tabs: Object.fromEntries(FLASH_TABS.map((tab) => [tab, { ...DEFAULT_BANNER }])),
};

const isObject = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v);

/** A file or page address: a path on this site, or a full web address. */
const isSafeUrl = (v) => typeof v === 'string' && v.length <= FLASH_LIMITS.url && /^(\/(?![/\\])|https?:\/\/)[^\s<>"'\\]*$/i.test(v);

const inRange = (v, { min, max }) => Number.isInteger(v) && v >= min && v <= max;
const isSize = (v) => Number.isInteger(v) && v > 0 && v <= 20000;
const isHeading = (v) => typeof v === 'string' && v.trim().length <= FLASH_LIMITS.heading && !/[<>]/.test(v);

function normalizeBanner(saved) {
  if (!isObject(saved)) return { ...DEFAULT_BANNER };
  const imageUrl = saved.imageUrl === '' ? '' : (isSafeUrl(saved.imageUrl) ? saved.imageUrl : DEFAULT_BANNER.imageUrl);
  // The picture's own size keeps its space on screen while it loads; unknown for a picture saved without it.
  const sized = isSize(saved.width) && isSize(saved.height);
  const fallbackSize = imageUrl === DEFAULT_BANNER.imageUrl ? DEFAULT_BANNER : { width: 0, height: 0 };
  return {
    enabled: saved.enabled !== false,
    imageUrl,
    width: sized ? saved.width : fallbackSize.width,
    height: sized ? saved.height : fallbackSize.height,
    shape: BANNER_ASPECT_RATIOS.includes(saved.shape) ? saved.shape : '',
    heading: isHeading(saved.heading) ? saved.heading.trim() : '',
    linkUrl: saved.linkUrl && isSafeUrl(saved.linkUrl) ? saved.linkUrl : '',
  };
}

/** What the storefront gets: the admin's choices, the default where nothing (or something invalid) is saved. */
function normalizeFlashScreens(saved) {
  const intro = isObject(saved?.intro) ? saved.intro : {};
  return {
    intro: {
      enabled: intro.enabled !== false,
      bannerSeconds: inRange(intro.bannerSeconds, FLASH_LIMITS.bannerSeconds) ? intro.bannerSeconds : DEFAULT_INTRO.bannerSeconds,
      videoUrl: intro.videoUrl && isSafeUrl(intro.videoUrl) ? intro.videoUrl : '',
      skipAfterSeconds: inRange(intro.skipAfterSeconds, FLASH_LIMITS.skipAfterSeconds) ? intro.skipAfterSeconds : DEFAULT_INTRO.skipAfterSeconds,
      repeat: FLASH_REPEAT.includes(intro.repeat) ? intro.repeat : DEFAULT_INTRO.repeat,
    },
    tabs: Object.fromEntries(FLASH_TABS.map((tab) => [tab, normalizeBanner(saved?.tabs?.[tab])])),
  };
}

/** Why an admin save is not acceptable, or null. */
function flashScreensError(input) {
  if (!isObject(input) || !isObject(input.intro) || !isObject(input.tabs)) return 'flashScreens needs an intro and tabs';
  const { intro, tabs } = input;
  if (typeof intro.enabled !== 'boolean') return 'Opening screen on/off is missing';
  const range = (value, { min, max }, label) => (inRange(value, { min, max }) ? null : `${label} must be a whole number from ${min} to ${max}`);
  const timer = range(intro.bannerSeconds, FLASH_LIMITS.bannerSeconds, 'Banner seconds')
    || range(intro.skipAfterSeconds, FLASH_LIMITS.skipAfterSeconds, 'Close button seconds');
  if (timer) return timer;
  if (intro.videoUrl !== '' && !isSafeUrl(intro.videoUrl)) return 'Video address is not valid';
  if (!FLASH_REPEAT.includes(intro.repeat)) return 'Choose how often the opening screen shows';
  const unknown = Object.keys(tabs).find((tab) => !FLASH_TABS.includes(tab));
  if (unknown) return `Unknown section: ${unknown}`;
  for (const tab of FLASH_TABS) {
    const banner = tabs[tab];
    if (banner === undefined) continue;
    if (!isObject(banner) || typeof banner.enabled !== 'boolean') return `${tab}: on/off is missing`;
    if (banner.imageUrl !== '' && !isSafeUrl(banner.imageUrl)) return `${tab}: banner image address is not valid`;
    if (banner.shape && !BANNER_ASPECT_RATIOS.includes(banner.shape)) return `${tab}: choose one of the listed shapes`;
    if (!isHeading(banner.heading ?? '')) return `${tab}: heading can be up to ${FLASH_LIMITS.heading} characters without < or >`;
    if (banner.linkUrl && !isSafeUrl(banner.linkUrl)) return `${tab}: link must start with / or https://`;
  }
  return null;
}

module.exports = {
  FLASH_TABS, FLASH_REPEAT, FLASH_LIMITS, DEFAULT_FLASH_SCREENS, normalizeFlashScreens, flashScreensError,
};
