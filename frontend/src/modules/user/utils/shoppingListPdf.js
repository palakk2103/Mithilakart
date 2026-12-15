/**
 * Real PDF download for "Download Shopping List".
 *
 * The old version opened a print window, which phones show as a pop-up with no way to save.
 * This draws the list on canvas pages (so ₹ and Hindi product names always render, whatever
 * fonts the phone has), wraps them in a small hand-written PDF and downloads the file.
 * No library: the PDF only needs one JPEG per A4 page.
 */

import { getImageUrl } from '../../../shared/utils/imageUtils';

const PAGE_W = 595; // A4 in points
const PAGE_H = 842;
const SCALE = 2; // canvas pixels per point (sharp on retina, ~150 dpi)
const MARGIN = 40;
const FONT = '"Segoe UI", Roboto, "Noto Sans", "Noto Sans Devanagari", Arial, sans-serif';

const rupees = (n) => `₹${Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const wrap = (ctx, text, maxWidth, maxLines = 2) => {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(next).width <= maxWidth || !cur) cur = next;
    else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) {
    lines.length = maxLines;
    let last = lines[maxLines - 1];
    while (last.length > 1 && ctx.measureText(`${last}…`).width > maxWidth) last = last.slice(0, -1);
    lines[maxLines - 1] = `${last}…`;
  }
  return lines.length ? lines : [''];
};

const newPage = () => {
  const canvas = document.createElement('canvas');
  canvas.width = PAGE_W * SCALE;
  canvas.height = PAGE_H * SCALE;
  const ctx = canvas.getContext('2d');
  ctx.scale(SCALE, SCALE);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);
  ctx.textBaseline = 'alphabetic';
  return { canvas, ctx };
};

const FALLBACK_SETTINGS = {
  title: 'Mithilakart — Shopping List',
  headerBanner: null,
  headerLines: [],
  footerLines: [{ text: 'Mithilakart', size: 'sm', bold: false, align: 'center', color: '' }],
  footerBanner: null,
  disclaimer: { enabled: true, text: 'Disclaimer: Product prices, discounts, stock availability, and applicable charges are subject to change. Displayed total is an estimate and may vary at checkout.' },
  show: { sourceCart: true, generatedAt: true, itemCount: true, availability: true, totals: true, pageNumbers: true },
  tabs: {},
};

const LINE_SIZE = { sm: 9, md: 11, lg: 15 };
const LINE_COLOR = '#334155';

const bannerOf = (b) => (b && typeof b.url === 'string' && b.url ? { url: b.url } : null);

/**
 * Settings saved before the full-width banners existed kept the banner as an image line (first image of the header,
 * last image of the footer). A full-width ("banner" size) one becomes the new banner. Does nothing once the banner
 * field has been saved. (The server does the same for the public settings; this keeps the admin page and any stale
 * copy right too.)
 */
export const upgradeLegacyBanners = (o) => {
  const out = { ...o };
  const h = Array.isArray(out.headerLines) ? out.headerLines : null;
  if (!('headerBanner' in out) && h && h[0]?.type === 'image' && h[0].size === 'banner') {
    out.headerBanner = { url: h[0].url };
    out.headerLines = h.slice(1);
  }
  const f = Array.isArray(out.footerLines) ? out.footerLines : null;
  const last = f && f[f.length - 1];
  if (!('footerBanner' in out) && last?.type === 'image' && last.size === 'banner') {
    out.footerBanner = { url: last.url };
    out.footerLines = f.slice(0, -1);
  }
  return out;
};

/** Admin settings (common + this cart's own design, if it has one) -> what to print. Missing settings = the standard PDF. */
export const resolvePdfSettings = (settings, tab) => {
  const base = upgradeLegacyBanners(settings && typeof settings === 'object' ? settings : FALLBACK_SETTINGS);
  const raw = (tab && base.tabs?.[tab]) || null;
  const o = raw ? upgradeLegacyBanners(raw) : {};
  const pick = (key, fallback) => (key in o ? o[key] : (key in base ? base[key] : fallback));
  return {
    title: typeof o.title === 'string' ? o.title : (typeof base.title === 'string' ? base.title : FALLBACK_SETTINGS.title),
    headerBanner: bannerOf(pick('headerBanner', null)),
    headerLines: o.headerLines || base.headerLines || [],
    footerLines: o.footerLines || base.footerLines || [],
    footerBanner: bannerOf(pick('footerBanner', null)),
    disclaimer: o.disclaimer || base.disclaimer || FALLBACK_SETTINGS.disclaimer,
    show: { ...FALLBACK_SETTINGS.show, ...(base.show || {}), ...(o.show || {}) },
  };
};

const pictureCache = new Map(); // address -> Promise<{ source, width, height } | null>

const decodePicture = async (blob) => {
  let source = null;
  if (typeof createImageBitmap === 'function') {
    try { source = await createImageBitmap(blob); } catch { source = null; }
  }
  if (!source) {
    const objectUrl = URL.createObjectURL(blob);
    try {
      source = await new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = objectUrl;
      });
    } catch { source = null; } finally { URL.revokeObjectURL(objectUrl); }
  }
  const width = source?.naturalWidth || source?.width || 0;
  const height = source?.naturalHeight || source?.height || 0;
  return width > 0 && height > 0 ? { source, width, height } : null;
};

/**
 * Loads one admin picture. It is fetched and decoded here (not drawn from a cross-origin <img>),
 * so the canvas stays clean and can still be saved as a JPEG. Returns null if it cannot be loaded.
 */
const loadPicture = (url) => {
  if (!pictureCache.has(url)) {
    const job = (async () => {
      try {
        const res = await fetch(getImageUrl(url), { credentials: 'omit' });
        if (!res.ok) return null;
        const blob = await res.blob();
        if (blob.type && !blob.type.startsWith('image/')) return null;
        return await decodePicture(blob);
      } catch { return null; }
    })().then((pic) => { if (!pic) pictureCache.delete(url); return pic; });
    pictureCache.set(url, job);
  }
  return pictureCache.get(url);
};

/**
 * Loads every picture the (resolved) header/footer uses. `failed` lists the ones that would be left out;
 * `tall` lists banners too tall to reach both page edges (use a wider picture, about 4:1).
 */
export const loadPdfImages = async (settings, tab) => {
  const cfg = resolvePdfSettings(settings, tab);
  const bannerUrls = [cfg.headerBanner?.url, cfg.footerBanner?.url].filter(Boolean);
  const urls = [...new Set([...bannerUrls, ...[...cfg.headerLines, ...cfg.footerLines].filter(isImageLine).map((l) => l.url)])];
  const images = new Map();
  const failed = [];
  await Promise.all(urls.map(async (u) => {
    const pic = await loadPicture(u);
    if (pic) images.set(u, pic); else failed.push(u);
  }));
  const tall = bannerUrls.filter((u) => images.has(u) && images.get(u).height * PAGE_W > images.get(u).width * BANNER_MAX_H);
  return { images, failed, tall };
};

const CONTENT_W = PAGE_W - MARGIN * 2;
// An image line keeps its own proportions: `banner` spans the page content, the others are a share of it.
const IMAGE_WIDTH = { banner: 1, lg: 0.7, md: 0.45, sm: 0.25 };
const IMAGE_MAX_H = 200; // a very tall image is scaled down (never cropped) to fit this
const IMAGE_GAP = 8;
// Full-width banners: edge to edge (no margin). Taller than this and the picture is scaled down (never cropped) and centred.
export const BANNER_MAX_H = 220;
const HEADER_MAX_H = 380; // header / footer blocks may not eat the page
const FOOTER_MAX_H = 300;

const lineHeight = (size) => Math.round(size * 1.4);

export const isImageLine = (l) => l?.type === 'image';

/** Where a full-width banner is drawn: the whole page width, natural proportions (shrunk only if taller than BANNER_MAX_H). */
const bannerBox = (pic) => {
  const natural = (pic.height / pic.width) * PAGE_W;
  if (natural <= BANNER_MAX_H) return { w: PAGE_W, h: natural, x: 0 };
  const scale = BANNER_MAX_H / pic.height;
  return { w: pic.width * scale, h: BANNER_MAX_H, x: (PAGE_W - pic.width * scale) / 2 };
};

const drawBanner = (ctx, pic, box, y) => {
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(pic.source, box.x, y, box.w, box.h);
};

const blockHeight = (p) => (p.kind === 'image' ? p.h + IMAGE_GAP : lineHeight(p.size));
const totalHeight = (laid) => laid.reduce((sum, p) => sum + blockHeight(p), 0);

/**
 * Wraps the admin lines to the page width and returns what to draw. `images` maps an image
 * address to its loaded picture; a line whose picture could not be loaded is skipped.
 * Lines past `maxH` (total height) are left out so the list always keeps room on the page.
 */
const layoutLines = (ctx, lines, images = null, maxH = Infinity) => {
  const laid = [];
  let used = 0;
  for (const l of lines) {
    let part;
    if (isImageLine(l)) {
      const pic = images?.get(l.url);
      if (!pic) continue;
      const scale = Math.min((CONTENT_W * (IMAGE_WIDTH[l.size] || 1)) / pic.width, IMAGE_MAX_H / pic.height);
      const w = pic.width * scale;
      const h = pic.height * scale;
      const align = l.align || 'center';
      const x = align === 'left' ? MARGIN : align === 'right' ? PAGE_W - MARGIN - w : (PAGE_W - w) / 2;
      part = [{ kind: 'image', pic, x, w, h }];
    } else {
      const size = LINE_SIZE[l.size] || LINE_SIZE.md;
      ctx.font = `${l.bold ? 'bold ' : ''}${size}px ${FONT}`;
      part = wrap(ctx, l.text, CONTENT_W, 4).map((text) => ({ kind: 'text', text, size, bold: !!l.bold, align: l.align || 'left', color: l.color || LINE_COLOR }));
    }
    const h = totalHeight(part);
    if (used + h > maxH) break;
    used += h;
    laid.push(...part);
  }
  return laid;
};

/** Draws laid-out lines from y downwards; returns the y after them. */
const drawLines = (ctx, laid, y) => {
  let cy = y;
  laid.forEach((l) => {
    if (l.kind === 'image') {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(l.pic.source, l.x, cy, l.w, l.h);
      cy += l.h + IMAGE_GAP;
      return;
    }
    cy += lineHeight(l.size);
    ctx.fillStyle = l.color;
    ctx.font = `${l.bold ? 'bold ' : ''}${l.size}px ${FONT}`;
    ctx.textAlign = l.align;
    const x = l.align === 'center' ? PAGE_W / 2 : l.align === 'right' ? PAGE_W - MARGIN : MARGIN;
    ctx.fillText(l.text, x, cy - 3);
  });
  return cy;
};

const drawTableHeader = (ctx, y, cols, showStock) => {
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(MARGIN, y, PAGE_W - MARGIN * 2, 22);
  ctx.fillStyle = '#334155';
  ctx.font = `bold 10px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('Product', MARGIN + 6, y + 15);
  ctx.textAlign = 'center';
  ctx.fillText('Qty', cols.qty, y + 15);
  ctx.textAlign = 'right';
  ctx.fillText('Price', cols.priceRight, y + 15);
  if (showStock) {
    ctx.textAlign = 'left';
    ctx.fillText('Availability', cols.stock, y + 15);
  }
  return y + 22;
};

/**
 * Lays the list out on as many A4 canvases as it needs.
 * Rows, prices and totals come from the cart; `cartLabel` names the cart it is from
 * ("Quick Shop Cart", "Merged Cart (…)"); the title, header/footer lines and disclaimer
 * come from the admin's settings (`settings`, with `tab` picking a per-cart override).
 */
export const renderShoppingListPages = ({ items = [], bill = null, generatedAt = new Date(), settings = null, tab = null, cartLabel = '', images = null }) => {
  const cfg = resolvePdfSettings(settings, tab);
  const showStock = cfg.show.availability;
  const cols = showStock
    ? { qty: 335, priceRight: 440, stock: 455 }
    : { qty: 400, priceRight: PAGE_W - MARGIN - 6, stock: 0 };
  const productW = cols.qty - MARGIN - 28;

  const pages = [];
  const startPage = () => { const p = newPage(); pages.push(p); return p; };
  let page = startPage();
  let { ctx } = page;

  // Full-width banners: the header one touches the top of the first page, the footer one the bottom of every page.
  const headerPic = cfg.headerBanner ? images?.get(cfg.headerBanner.url) : null;
  const footerPic = cfg.footerBanner ? images?.get(cfg.footerBanner.url) : null;
  const headerBox = headerPic ? bannerBox(headerPic) : null;
  const footerBox = footerPic ? bannerBox(footerPic) : null;

  // Footer block (admin lines + page number) is the same height on every page, so reserve it up front.
  const footerLaid = layoutLines(ctx, cfg.footerLines, images, FOOTER_MAX_H);
  const footerH = totalHeight(footerLaid) + (cfg.show.pageNumbers ? 16 : 0);
  // Above the footer banner (or the page edge): the footer lines and the page number.
  const footerBottomY = footerBox ? PAGE_H - footerBox.h - 8 : PAGE_H - 24;
  const bottom = footerBottomY - footerH - 14; // lowest y the body may reach

  // Header: pictures placed before the first text line print above the title (logo / banner),
  // everything after them goes under the title, in the order the admin set.
  const firstText = cfg.headerLines.findIndex((l) => !isImageLine(l));
  const topCount = firstText === -1 ? cfg.headerLines.length : firstText;
  const topLaid = layoutLines(ctx, cfg.headerLines.slice(0, topCount), images, HEADER_MAX_H);
  const restLaid = layoutLines(ctx, cfg.headerLines.slice(topCount), images, Math.max(0, HEADER_MAX_H - totalHeight(topLaid)));

  if (headerBox) drawBanner(ctx, headerPic, headerBox, 0);
  const bodyTop = headerBox ? headerBox.h + 18 : MARGIN;
  let y = topLaid.length ? drawLines(ctx, topLaid, headerBox ? bodyTop - 4 : MARGIN - 14) + 4 : bodyTop;
  if (cfg.title) {
    ctx.fillStyle = '#15803d';
    ctx.font = `bold 20px ${FONT}`;
    ctx.textAlign = 'left';
    wrap(ctx, cfg.title, PAGE_W - MARGIN * 2, 2).forEach((ln) => { ctx.fillText(ln, MARGIN, y + 18); y += 26; });
  }
  y = drawLines(ctx, restLaid, y + 2);

  const meta = [];
  if (cfg.show.sourceCart && cartLabel) meta.push(cartLabel);
  if (cfg.show.generatedAt) meta.push(`Generated on ${generatedAt.toLocaleString('en-IN')}`);
  if (cfg.show.itemCount) meta.push(`${items.length} item${items.length === 1 ? '' : 's'}`);
  if (meta.length) {
    ctx.fillStyle = '#64748b';
    ctx.font = `10px ${FONT}`;
    ctx.textAlign = 'left';
    wrap(ctx, meta.join('  ·  '), PAGE_W - MARGIN * 2, 2).forEach((ln) => { ctx.fillText(ln, MARGIN, y + 16); y += 14; });
    y += 4;
  }
  y += 10;
  y = drawTableHeader(ctx, y, cols, showStock);

  const breakPage = () => {
    page = startPage();
    ({ ctx } = page);
    y = drawTableHeader(ctx, MARGIN, cols, showStock);
  };

  items.forEach((it) => {
    ctx.font = `bold 11px ${FONT}`;
    const nameLines = wrap(ctx, it.name, productW);
    const sub = it.mergedFromLabel ? `Merged from ${it.mergedFromLabel}` : '';
    const rowH = 12 + nameLines.length * 14 + (sub ? 12 : 0);
    if (y + rowH > bottom) breakPage();

    ctx.fillStyle = '#0f172a';
    ctx.font = `bold 11px ${FONT}`;
    ctx.textAlign = 'left';
    nameLines.forEach((ln, i) => ctx.fillText(ln, MARGIN + 6, y + 17 + i * 14));
    if (sub) {
      ctx.fillStyle = '#64748b';
      ctx.font = `9px ${FONT}`;
      ctx.fillText(sub, MARGIN + 6, y + 17 + nameLines.length * 14);
    }
    ctx.fillStyle = '#0f172a';
    ctx.font = `11px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(String(it.qty || it.quantity || 1), cols.qty, y + 17);
    ctx.textAlign = 'right';
    ctx.fillText(rupees(it.price), cols.priceRight, y + 17);
    if (showStock) {
      const out = it.stock !== undefined && it.stock !== null && Number(it.stock) <= 0;
      ctx.textAlign = 'left';
      ctx.fillStyle = out ? '#be123c' : '#15803d';
      ctx.font = `bold 10px ${FONT}`;
      ctx.fillText(out ? 'Out of Stock' : 'In Stock', cols.stock, y + 17);
    }

    y += rowH;
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(MARGIN, y);
    ctx.lineTo(PAGE_W - MARGIN, y);
    ctx.stroke();
  });

  // Totals + disclaimer must stay together.
  const disclaimerText = cfg.disclaimer?.enabled !== false ? String(cfg.disclaimer?.text || '').trim() : '';
  ctx.font = `10px ${FONT}`;
  const disclaimer = disclaimerText ? wrap(ctx, disclaimerText, PAGE_W - MARGIN * 2, 6) : [];
  const needed = (cfg.show.totals ? 52 : 0) + (disclaimer.length ? 10 + disclaimer.length * 12 : 0);
  if (needed && y + needed > bottom) breakPage();
  if (cfg.show.totals) {
    y += 22;
    ctx.textAlign = 'right';
    ctx.fillStyle = '#334155';
    ctx.font = `11px ${FONT}`;
    ctx.fillText(`Subtotal:  ${rupees(bill?.subtotal)}`, PAGE_W - MARGIN, y);
    y += 18;
    ctx.fillStyle = '#0f172a';
    ctx.font = `bold 13px ${FONT}`;
    ctx.fillText(`Estimated Total:  ${rupees(bill?.total)}`, PAGE_W - MARGIN, y);
    y += 10;
  }
  if (disclaimer.length) {
    y += 18;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#64748b';
    ctx.font = `10px ${FONT}`;
    disclaimer.forEach((ln, i) => ctx.fillText(ln, MARGIN, y + i * 12));
  }

  pages.forEach(({ ctx: c }, i) => {
    if (footerBox) drawBanner(c, footerPic, footerBox, PAGE_H - footerBox.h);
    let fy = footerBottomY - footerH;
    fy = drawLines(c, footerLaid, fy);
    if (cfg.show.pageNumbers) {
      c.fillStyle = '#94a3b8';
      c.font = `9px ${FONT}`;
      c.textAlign = 'center';
      c.fillText(`Page ${i + 1} of ${pages.length}`, PAGE_W / 2, fy + 12);
    }
  });
  return pages.map((p) => p.canvas);
};

const dataUrlToBytes = (dataUrl) => {
  const bin = atob(dataUrl.slice(dataUrl.indexOf(',') + 1));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
  return bytes;
};

/** One full-page JPEG per page, packed into a valid PDF 1.4 file. */
export const buildPdfFromJpegPages = (pages) => {
  const enc = new TextEncoder();
  const chunks = [];
  const offsets = [];
  let length = 0;
  const push = (u8) => { chunks.push(u8); length += u8.length; };
  const text = (s) => push(enc.encode(s));
  const begin = (n) => { offsets[n] = length; text(`${n} 0 obj\n`); };

  const pageObj = (i) => 3 + i * 3;
  text('%PDF-1.4\n');
  push(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));

  begin(1);
  text('<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
  begin(2);
  text(`<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${pageObj(i)} 0 R`).join(' ')}] >>\nendobj\n`);

  pages.forEach((p, i) => {
    const img = pageObj(i) + 1;
    const content = pageObj(i) + 2;
    begin(pageObj(i));
    text(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /XObject << /Im0 ${img} 0 R >> >> /Contents ${content} 0 R >>\nendobj\n`);
    begin(img);
    text(`<< /Type /XObject /Subtype /Image /Width ${p.width} /Height ${p.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpeg.length} >>\nstream\n`);
    push(p.jpeg);
    text('\nendstream\nendobj\n');
    const draw = `q ${PAGE_W} 0 0 ${PAGE_H} 0 0 cm /Im0 Do Q`;
    begin(content);
    text(`<< /Length ${draw.length} >>\nstream\n${draw}\nendstream\nendobj\n`);
  });

  const objectCount = 2 + pages.length * 3;
  const xrefAt = length;
  text(`xref\n0 ${objectCount + 1}\n0000000000 65535 f \n`);
  for (let n = 1; n <= objectCount; n += 1) text(`${String(offsets[n]).padStart(10, '0')} 00000 n \n`);
  text(`trailer\n<< /Size ${objectCount + 1} /Root 1 0 R >>\nstartxref\n${xrefAt}\n%%EOF\n`);
  return new Blob(chunks, { type: 'application/pdf' });
};

export const buildShoppingListPdf = async (opts) => {
  try { await document.fonts?.ready; } catch { /* font loading API unavailable */ }
  const { images } = await loadPdfImages(opts.settings, opts.tab);
  const canvases = renderShoppingListPages({ ...opts, images });
  const pages = canvases.map((c) => ({ width: c.width, height: c.height, jpeg: dataUrlToBytes(c.toDataURL('image/jpeg', 0.92)) }));
  return buildPdfFromJpegPages(pages);
};

export const SHOPPING_LIST_FILENAME = 'Mithilakart_Shopping_List.pdf';

/** Builds the PDF and saves it to the device (a real download, no print pop-up). */
/** `options`: { settings (admin), tab, cartLabel }. */
export const downloadShoppingListPdf = async (items, bill, options = {}) => {
  const blob = await buildShoppingListPdf({ items, bill, ...options });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = SHOPPING_LIST_FILENAME;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  return blob;
};
