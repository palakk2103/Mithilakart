/**
 * Real PDF download for "Download Shopping List".
 *
 * The old version opened a print window, which phones show as a pop-up with no way to save.
 * This draws the list on canvas pages (so ₹ and Hindi product names always render, whatever
 * fonts the phone has), wraps them in a small hand-written PDF and downloads the file.
 * No library: the PDF only needs one JPEG per A4 page.
 */

const PAGE_W = 595; // A4 in points
const PAGE_H = 842;
const SCALE = 2; // canvas pixels per point (sharp on retina, ~150 dpi)
const MARGIN = 40;
const FONT = '"Segoe UI", Roboto, "Noto Sans", "Noto Sans Devanagari", Arial, sans-serif';
const COL = { qty: 335, priceRight: 440, stock: 455 };
const PRODUCT_W = COL.qty - MARGIN - 28;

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

const drawTableHeader = (ctx, y) => {
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(MARGIN, y, PAGE_W - MARGIN * 2, 22);
  ctx.fillStyle = '#334155';
  ctx.font = `bold 10px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('Product', MARGIN + 6, y + 15);
  ctx.textAlign = 'center';
  ctx.fillText('Qty', COL.qty, y + 15);
  ctx.textAlign = 'right';
  ctx.fillText('Price', COL.priceRight, y + 15);
  ctx.textAlign = 'left';
  ctx.fillText('Availability', COL.stock, y + 15);
  return y + 22;
};

/** Lays the list out on as many A4 canvases as it needs. */
export const renderShoppingListPages = ({ items = [], bill = null, generatedAt = new Date() }) => {
  const pages = [];
  let page = newPage();
  pages.push(page);
  let { ctx } = page;
  let y = MARGIN;

  ctx.fillStyle = '#15803d';
  ctx.font = `bold 20px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('MithilaKart — Shopping List', MARGIN, y + 18);
  ctx.fillStyle = '#64748b';
  ctx.font = `10px ${FONT}`;
  ctx.fillText(`Generated on ${generatedAt.toLocaleString('en-IN')}  ·  ${items.length} item${items.length === 1 ? '' : 's'}`, MARGIN, y + 36);
  y += 54;
  y = drawTableHeader(ctx, y);

  const breakPage = () => {
    page = newPage();
    pages.push(page);
    ({ ctx } = page);
    y = drawTableHeader(ctx, MARGIN);
  };

  items.forEach((it) => {
    ctx.font = `bold 11px ${FONT}`;
    const nameLines = wrap(ctx, it.name, PRODUCT_W);
    const sub = it.mergedFromLabel ? `Merged from ${it.mergedFromLabel}` : '';
    const rowH = 12 + nameLines.length * 14 + (sub ? 12 : 0);
    if (y + rowH > PAGE_H - 70) breakPage();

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
    ctx.fillText(String(it.qty || it.quantity || 1), COL.qty, y + 17);
    ctx.textAlign = 'right';
    ctx.fillText(rupees(it.price), COL.priceRight, y + 17);
    const out = it.stock !== undefined && it.stock !== null && Number(it.stock) <= 0;
    ctx.textAlign = 'left';
    ctx.fillStyle = out ? '#be123c' : '#15803d';
    ctx.font = `bold 10px ${FONT}`;
    ctx.fillText(out ? 'Out of Stock' : 'In Stock', COL.stock, y + 17);

    y += rowH;
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(MARGIN, y);
    ctx.lineTo(PAGE_W - MARGIN, y);
    ctx.stroke();
  });

  // Totals + disclaimer must stay together.
  ctx.font = `10px ${FONT}`;
  const disclaimer = wrap(
    ctx,
    'Disclaimer: Product prices, discounts, stock availability, and applicable charges are subject to change. Displayed total is an estimate and may vary at checkout.',
    PAGE_W - MARGIN * 2,
    4,
  );
  if (y + 70 + disclaimer.length * 12 > PAGE_H - 50) breakPage();
  y += 22;
  ctx.textAlign = 'right';
  ctx.fillStyle = '#334155';
  ctx.font = `11px ${FONT}`;
  ctx.fillText(`Subtotal:  ${rupees(bill?.subtotal)}`, PAGE_W - MARGIN, y);
  y += 18;
  ctx.fillStyle = '#0f172a';
  ctx.font = `bold 13px ${FONT}`;
  ctx.fillText(`Estimated Total:  ${rupees(bill?.total)}`, PAGE_W - MARGIN, y);
  y += 28;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#64748b';
  ctx.font = `9px ${FONT}`;
  disclaimer.forEach((ln, i) => ctx.fillText(ln, MARGIN, y + i * 12));

  pages.forEach(({ ctx: c }, i) => {
    c.fillStyle = '#94a3b8';
    c.font = `9px ${FONT}`;
    c.textAlign = 'center';
    c.fillText(`MithilaKart  ·  Page ${i + 1} of ${pages.length}`, PAGE_W / 2, PAGE_H - 24);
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
  const canvases = renderShoppingListPages(opts);
  const pages = canvases.map((c) => ({ width: c.width, height: c.height, jpeg: dataUrlToBytes(c.toDataURL('image/jpeg', 0.92)) }));
  return buildPdfFromJpegPages(pages);
};

export const SHOPPING_LIST_FILENAME = 'MithilaKart_Shopping_List.pdf';

/** Builds the PDF and saves it to the device (a real download, no print pop-up). */
export const downloadShoppingListPdf = async (items, bill) => {
  const blob = await buildShoppingListPdf({ items, bill });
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
