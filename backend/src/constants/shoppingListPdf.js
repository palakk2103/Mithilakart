/**
 * Admin-editable content of the "Download Shopping List" PDF.
 *
 * Product rows, prices, totals, the cart name and the date come from the customer's cart.
 * Everything else — the title, free-text header/footer lines, the disclaimer and which
 * extras are shown — is set here, once for all carts and optionally per cart (tab).
 *
 * Shape of the `shoppingListPdf` platform setting:
 *   title, headerBanner{ url } | null, headerLines[], footerLines[], footerBanner{ url } | null,
 *   disclaimer{ enabled, text }, show{ … }
 *   headerBanner / footerBanner – ONE picture each, printed full width edge to edge: the header banner touches the
 *   top of the first page, the footer banner touches the bottom of every page.
 *   tabs – per cart override of title / headerBanner / headerLines / footerLines / footerBanner / disclaimer / show
 *   (a part that is absent = use the common one)
 * A line is either text   { type:'text', text, size: sm|md|lg, bold, align: left|center|right, color: '#hex' | '' }
 * or an image             { type:'image', url, size: banner|lg|md|sm, align: left|center|right }.
 * An image keeps its own proportions (banner = full page width; the others are a share of it).
 */
const TABS = ['mithilakart', 'quick_shop', 'mithilak', 'groceries_fresh'];
const SIZES = ['sm', 'md', 'lg'];
const ALIGNS = ['left', 'center', 'right'];
const IMAGE_SIZES = ['banner', 'lg', 'md', 'sm'];
const MAX_IMAGE_URL_LENGTH = 500;
// Uploaded files live under /uploads/…; an https:// link to an image is allowed too.
const IMAGE_URL_RE = /^(\/uploads\/[^\s<>"'\\]+|https?:\/\/[^\s<>"'\\]+)$/i;
const MAX_LINES = 8;
const MAX_LINE_LENGTH = 200;
const MAX_TITLE_LENGTH = 80;
const MAX_DISCLAIMER_LENGTH = 600;
const SHOW_FLAGS = ['sourceCart', 'generatedAt', 'itemCount', 'availability', 'totals', 'pageNumbers'];

const COLOR_RE = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

const DEFAULT_DISCLAIMER_TEXT = 'Disclaimer: Product prices, discounts, stock availability, and applicable charges are subject to change. Displayed total is an estimate and may vary at checkout.';

const DEFAULT_SHOPPING_LIST_PDF = {
  title: 'Mithilakart — Shopping List',
  headerBanner: null,
  headerLines: [],
  footerLines: [{ type: 'text', text: 'Mithilakart', size: 'sm', bold: false, align: 'center', color: '' }],
  footerBanner: null,
  disclaimer: { enabled: true, text: DEFAULT_DISCLAIMER_TEXT },
  show: { sourceCart: true, generatedAt: true, itemCount: true, availability: true, totals: true, pageNumbers: true },
  tabs: {},
};

const clean = (v, max) => (typeof v === 'string' ? v.replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, max) : '');

const isImageLine = (l) => l?.type === 'image';

function normalizeLine(l) {
  if (isImageLine(l)) {
    const url = typeof l.url === 'string' ? l.url.trim() : '';
    if (!url || url.length > MAX_IMAGE_URL_LENGTH || !IMAGE_URL_RE.test(url)) return null;
    return {
      type: 'image',
      url,
      size: IMAGE_SIZES.includes(l.size) ? l.size : 'banner',
      align: ALIGNS.includes(l.align) ? l.align : 'center',
    };
  }
  const text = clean(l?.text, MAX_LINE_LENGTH);
  if (!text) return null;
  return {
    type: 'text',
    text,
    size: SIZES.includes(l.size) ? l.size : 'md',
    bold: l.bold === true,
    align: ALIGNS.includes(l.align) ? l.align : 'left',
    color: typeof l.color === 'string' && COLOR_RE.test(l.color.trim()) ? l.color.trim() : '',
  };
}

/** A banner is one uploaded / https picture, or nothing (null). */
function normalizeBanner(b) {
  const url = typeof b === 'string' ? b.trim() : (b && typeof b.url === 'string' ? b.url.trim() : '');
  if (!url || url.length > MAX_IMAGE_URL_LENGTH || !IMAGE_URL_RE.test(url)) return null;
  return { url };
}

/**
 * Settings saved before the full-width banners existed kept the banner as an image line: the first image of the header,
 * the last image of the footer. Turn a full-width ("banner" size) one of those into the new banner, so existing banners
 * keep working (now edge to edge) without anyone re-saving. Only applies when the new field was never saved.
 */
function upgradeLegacyBanners(o) {
  const out = { ...o };
  if (!('headerBanner' in out) && Array.isArray(out.headerLines) && isImageLine(out.headerLines[0]) && out.headerLines[0].size === 'banner') {
    out.headerBanner = { url: out.headerLines[0].url };
    out.headerLines = out.headerLines.slice(1);
  }
  const f = out.footerLines;
  if (!('footerBanner' in out) && Array.isArray(f) && f.length && isImageLine(f[f.length - 1]) && f[f.length - 1].size === 'banner') {
    out.footerBanner = { url: f[f.length - 1].url };
    out.footerLines = f.slice(0, -1);
  }
  return out;
}

const normalizeLines = (list) => (Array.isArray(list) ? list.map(normalizeLine).filter(Boolean).slice(0, MAX_LINES) : []);

function normalizeDisclaimer(d, fallback) {
  if (!d || typeof d !== 'object') return fallback;
  return {
    enabled: d.enabled !== false,
    // The text keeps its line breaks out: the PDF wraps it itself.
    text: clean(d.text, MAX_DISCLAIMER_LENGTH),
  };
}

/** Saved value -> complete, safe settings (missing parts fall back to the standard PDF). */
function normalizeShoppingListPdf(saved) {
  const src = saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
  const D = DEFAULT_SHOPPING_LIST_PDF;

  const tabs = {};
  TABS.forEach((t) => {
    const raw = src.tabs?.[t];
    if (!raw || typeof raw !== 'object') return;
    const o = upgradeLegacyBanners({
      ...raw,
      headerLines: Array.isArray(raw.headerLines) ? normalizeLines(raw.headerLines) : undefined,
      footerLines: Array.isArray(raw.footerLines) ? normalizeLines(raw.footerLines) : undefined,
    });
    const out = {};
    if (typeof raw.title === 'string') out.title = clean(raw.title, MAX_TITLE_LENGTH);
    if ('headerBanner' in o) out.headerBanner = normalizeBanner(o.headerBanner);
    if (Array.isArray(o.headerLines)) out.headerLines = o.headerLines;
    if (Array.isArray(o.footerLines)) out.footerLines = o.footerLines;
    if ('footerBanner' in o) out.footerBanner = normalizeBanner(o.footerBanner);
    if (raw.disclaimer && typeof raw.disclaimer === 'object') out.disclaimer = normalizeDisclaimer(raw.disclaimer, D.disclaimer);
    if (raw.show && typeof raw.show === 'object' && !Array.isArray(raw.show)) {
      const sh = {};
      SHOW_FLAGS.forEach((k) => { if (k in raw.show) sh[k] = raw.show[k] !== false; });
      if (Object.keys(sh).length) out.show = sh;
    }
    if (Object.keys(out).length) tabs[t] = out;
  });

  const show = {};
  SHOW_FLAGS.forEach((k) => { show[k] = src.show && k in src.show ? src.show[k] !== false : D.show[k]; });

  const root = upgradeLegacyBanners({
    ...src,
    headerLines: Array.isArray(src.headerLines) ? normalizeLines(src.headerLines) : D.headerLines,
    footerLines: Array.isArray(src.footerLines) ? normalizeLines(src.footerLines) : D.footerLines,
  });

  return {
    title: 'title' in src ? clean(src.title, MAX_TITLE_LENGTH) : D.title,
    headerBanner: 'headerBanner' in root ? normalizeBanner(root.headerBanner) : D.headerBanner,
    headerLines: root.headerLines,
    footerLines: root.footerLines,
    footerBanner: 'footerBanner' in root ? normalizeBanner(root.footerBanner) : D.footerBanner,
    disclaimer: normalizeDisclaimer(src.disclaimer, D.disclaimer),
    show,
    tabs,
  };
}

module.exports = {
  TABS,
  SIZES,
  ALIGNS,
  IMAGE_SIZES,
  MAX_IMAGE_URL_LENGTH,
  IMAGE_URL_RE,
  MAX_LINES,
  MAX_LINE_LENGTH,
  MAX_TITLE_LENGTH,
  MAX_DISCLAIMER_LENGTH,
  SHOW_FLAGS,
  DEFAULT_SHOPPING_LIST_PDF,
  normalizeShoppingListPdf,
  normalizeBanner,
};
