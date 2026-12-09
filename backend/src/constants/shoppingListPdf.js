/**
 * Admin-editable content of the "Download Shopping List" PDF.
 *
 * Product rows, prices, totals, the cart name and the date come from the customer's cart.
 * Everything else — the title, free-text header/footer lines, the disclaimer and which
 * extras are shown — is set here, once for all carts and optionally per cart (tab).
 *
 * Shape of the `shoppingListPdf` platform setting:
 *   title, headerLines[], footerLines[], disclaimer{ enabled, text }, show{ … }
 *   tabs – per cart override of headerLines / footerLines / disclaimer (absent = use the common one)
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
  headerLines: [],
  footerLines: [{ type: 'text', text: 'Mithilakart', size: 'sm', bold: false, align: 'center', color: '' }],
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
    const o = src.tabs?.[t];
    if (!o || typeof o !== 'object') return;
    const out = {};
    if (Array.isArray(o.headerLines)) out.headerLines = normalizeLines(o.headerLines);
    if (Array.isArray(o.footerLines)) out.footerLines = normalizeLines(o.footerLines);
    if (o.disclaimer && typeof o.disclaimer === 'object') out.disclaimer = normalizeDisclaimer(o.disclaimer, D.disclaimer);
    if (Object.keys(out).length) tabs[t] = out;
  });

  const show = {};
  SHOW_FLAGS.forEach((k) => { show[k] = src.show && k in src.show ? src.show[k] !== false : D.show[k]; });

  return {
    title: 'title' in src ? clean(src.title, MAX_TITLE_LENGTH) : D.title,
    headerLines: Array.isArray(src.headerLines) ? normalizeLines(src.headerLines) : D.headerLines,
    footerLines: Array.isArray(src.footerLines) ? normalizeLines(src.footerLines) : D.footerLines,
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
};
