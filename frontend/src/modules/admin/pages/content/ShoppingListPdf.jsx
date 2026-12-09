import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, ImagePlus, Loader2, RotateCcw, Save, Type, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { settingsApi } from '../../services/api';
import { loadPdfImages, renderShoppingListPages } from '../../../user/utils/shoppingListPdf';
import { uploadCmsImage } from '../../../../shared/services/uploadService';
import { getImageUrl } from '../../../../shared/utils/imageUtils';

const TABS = [
  { key: 'mithilakart', label: 'Mithilakart' },
  { key: 'quick_shop', label: 'Quick Shop' },
  { key: 'mithilak', label: 'Mithilak' },
  { key: 'groceries_fresh', label: 'Fresh & Groceries' },
];
const CART_LABEL = { mithilakart: 'Mithilakart Cart', quick_shop: 'Quick Shop Cart', mithilak: 'Mithilak Cart', groceries_fresh: 'Fresh & Groceries Cart' };

const SHOW_FLAGS = [
  ['sourceCart', 'Cart name', 'Which cart the list is from, e.g. "Quick Shop Cart" or "Merged Cart (…)"'],
  ['generatedAt', 'Date & time', 'When the list was downloaded'],
  ['itemCount', 'Item count', 'e.g. "3 items"'],
  ['availability', 'Availability column', 'In Stock / Out of Stock next to each product'],
  ['totals', 'Subtotal & estimated total', 'Totals under the product list'],
  ['pageNumbers', 'Page numbers', '"Page 1 of 2" at the bottom of every page'],
];

const MAX_LINES = 8;
const MAX_LINE_LENGTH = 200;
const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;
const clone = (v) => JSON.parse(JSON.stringify(v));
const newLine = () => ({ type: 'text', text: '', size: 'md', bold: false, align: 'left', color: '' });
const newImage = () => ({ type: 'image', url: '', size: 'banner', align: 'center' });
const isImage = (l) => l?.type === 'image';
const IMAGE_SIZE_LABEL = { banner: 'Banner — full width', lg: 'Large', md: 'Medium', sm: 'Small (logo)' };
const MAX_IMAGE_MB = 5;

const SAMPLE_ITEMS = [
  { name: 'Sample product — Kajal (Black)', qty: 2, price: 120, stock: 10 },
  { name: 'Sample product — Basmati Rice 5 kg', qty: 1, price: 640, stock: 4 },
  { name: 'Sample product — Out of stock item', qty: 1, price: 99, stock: 0 },
];
const SAMPLE_BILL = { subtotal: 979, total: 979 };

const card = 'rounded-3xl border border-slate-200/70 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,.04),0_8px_24px_-12px_rgba(15,23,42,.12)]';
const field = 'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-800 outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-200';

/** Saved value over the server defaults. */
function complete(defaults, saved) {
  const d = clone(defaults);
  const s = saved && typeof saved === 'object' ? saved : {};
  return {
    title: 'title' in s ? s.title : d.title,
    headerLines: Array.isArray(s.headerLines) ? s.headerLines : d.headerLines,
    footerLines: Array.isArray(s.footerLines) ? s.footerLines : d.footerLines,
    disclaimer: { ...d.disclaimer, ...(s.disclaimer || {}) },
    show: { ...d.show, ...(s.show || {}) },
    tabs: clone(s.tabs || {}),
  };
}

/** One image / banner line: upload, size, alignment. The picture keeps its own proportions in the PDF. */
const ImageRow = ({ name, i, line, set }) => {
  const input = useRef(null);
  const [busy, setBusy] = useState(false);
  const pick = async (file) => {
    if (!file) return;
    if (!/^image\/(png|jpe?g|webp)$/i.test(file.type)) { toast.error('Use a PNG, JPG or WEBP image'); return; }
    if (file.size > MAX_IMAGE_MB * 1024 * 1024) { toast.error(`Image must be under ${MAX_IMAGE_MB} MB`); return; }
    setBusy(true);
    try { set(i, { url: await uploadCmsImage(file) }); }
    catch (e) { toast.error(e?.message || 'Image upload failed'); }
    finally { setBusy(false); if (input.current) input.current.value = ''; }
  };
  return (
    <>
      <div className="flex items-center gap-3">
        <div className="flex h-16 w-28 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-white">
          {line.url ? <img src={getImageUrl(line.url)} alt={`${name} image ${i + 1}`} className="max-h-full max-w-full object-contain" /> : <ImagePlus size={20} className="text-slate-300" />}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold text-slate-700">Image / banner</p>
          <p className="text-[11px] text-slate-500">PNG, JPG or WEBP, up to {MAX_IMAGE_MB} MB. It is never cropped — the whole picture is printed.</p>
        </div>
        <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" aria-label={`${name} image ${i + 1} file`} onChange={(e) => pick(e.target.files?.[0])} />
        <button type="button" disabled={busy} onClick={() => input.current?.click()} className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-[11px] font-bold text-white disabled:opacity-60">
          {busy ? <Loader2 size={13} className="animate-spin" /> : <ImagePlus size={13} />} {line.url ? 'Replace' : 'Upload'}
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <select aria-label={`${name} image ${i + 1} size`} value={line.size || 'banner'} onChange={(e) => set(i, { size: e.target.value })} className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-bold text-slate-700">
          {Object.entries(IMAGE_SIZE_LABEL).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
        </select>
        <div className="inline-flex overflow-hidden rounded-lg border border-slate-200 bg-white" role="group" aria-label={`${name} image ${i + 1} alignment`}>
          {['left', 'center', 'right'].map((a) => (
            <button key={a} type="button" aria-pressed={(line.align || 'center') === a} onClick={() => set(i, { align: a })} className={`px-2.5 py-1.5 text-xs font-bold capitalize ${(line.align || 'center') === a ? 'bg-slate-900 text-white' : 'text-slate-600'}`}>{a}</button>
          ))}
        </div>
      </div>
    </>
  );
};

/** Editable list of header / footer items: free-text lines and images / banners, in print order. */
const LinesEditor = ({ name, lines, onChange, addLabel, placeholder }) => {
  const set = (i, patch) => onChange(lines.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  const move = (i, dir) => {
    const j = i + dir;
    if (j < 0 || j >= lines.length) return;
    const next = [...lines];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };
  return (
    <div className="space-y-2.5">
      {lines.length === 0 && <p className="rounded-xl border border-dashed border-slate-200 px-3 py-3 text-xs font-medium text-slate-500">Nothing here. Nothing is printed.</p>}
      {lines.map((l, i) => {
        const badColour = !isImage(l) && l.color && !HEX.test(l.color);
        const mover = (
          <span className="ml-auto inline-flex gap-1">
            <button type="button" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)} className="rounded-lg border border-slate-200 bg-white p-1.5 disabled:opacity-30"><ArrowUp size={14} /></button>
            <button type="button" aria-label="Move down" disabled={i === lines.length - 1} onClick={() => move(i, 1)} className="rounded-lg border border-slate-200 bg-white p-1.5 disabled:opacity-30"><ArrowDown size={14} /></button>
            <button type="button" aria-label={`Remove ${name} ${isImage(l) ? 'image' : 'line'} ${i + 1}`} onClick={() => onChange(lines.filter((_, j) => j !== i))} className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50"><X size={15} /></button>
          </span>
        );
        if (isImage(l)) {
          return (
            <div key={i} className="space-y-2 rounded-xl border border-slate-200/70 bg-slate-50 p-2.5" data-testid="pdf-image-line">
              <ImageRow name={name} i={i} line={l} set={set} />
              <div className="flex">{mover}</div>
            </div>
          );
        }
        return (
          <div key={i} className="space-y-2 rounded-xl border border-slate-200/70 bg-slate-50 p-2.5" data-testid="pdf-line">
            <input
              aria-label={`${name} line ${i + 1} text`}
              value={l.text}
              maxLength={MAX_LINE_LENGTH}
              placeholder={placeholder}
              onChange={(e) => set(i, { text: e.target.value })}
              className={field}
            />
            <div className="flex flex-wrap items-center gap-2">
              <select aria-label={`${name} line ${i + 1} size`} value={l.size} onChange={(e) => set(i, { size: e.target.value })} className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-bold text-slate-700">
                <option value="sm">Small</option>
                <option value="md">Medium</option>
                <option value="lg">Large</option>
              </select>
              <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700">
                <input type="checkbox" className="h-4 w-4 accent-blue-600" checked={l.bold} onChange={(e) => set(i, { bold: e.target.checked })} /> Bold
              </label>
              <div className="inline-flex overflow-hidden rounded-lg border border-slate-200 bg-white" role="group" aria-label={`${name} line ${i + 1} alignment`}>
                {['left', 'center', 'right'].map((a) => (
                  <button key={a} type="button" aria-pressed={l.align === a} onClick={() => set(i, { align: a })} className={`px-2.5 py-1.5 text-xs font-bold capitalize ${l.align === a ? 'bg-slate-900 text-white' : 'text-slate-600'}`}>{a}</button>
                ))}
              </div>
              <input type="color" aria-label={`${name} line ${i + 1} colour`} value={HEX.test(l.color || '') && l.color.length === 7 ? l.color : '#334155'} onChange={(e) => set(i, { color: e.target.value })} className="h-8 w-9 cursor-pointer rounded-lg border border-slate-200 bg-white p-0.5" />
              <input aria-label={`${name} line ${i + 1} colour hex`} value={l.color || ''} placeholder="auto" onChange={(e) => set(i, { color: e.target.value.trim() })} className={`w-20 rounded-lg border px-2 py-1.5 font-mono text-xs ${badColour ? 'border-red-400 bg-red-50' : 'border-slate-200'}`} />
              {mover}
            </div>
          </div>
        );
      })}
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={lines.length >= MAX_LINES} onClick={() => onChange([...lines, newLine()])} className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-[11px] font-bold text-white disabled:opacity-40">
          <Type size={13} /> {addLabel}
        </button>
        <button type="button" disabled={lines.length >= MAX_LINES} onClick={() => onChange([...lines, newImage()])} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-[11px] font-bold text-slate-800 disabled:opacity-40" data-testid={`add-${name.toLowerCase()}-image`}>
          <ImagePlus size={13} /> Add image / banner
        </button>
        {lines.length >= MAX_LINES && <span className="self-center text-[11px] font-semibold text-slate-500">(max {MAX_LINES})</span>}
      </div>
    </div>
  );
};

/** A part (header lines / footer lines / disclaimer) that a cart can override or inherit. */
const Part = ({ title, hint, scope, overridden, onToggleOverride, children }) => (
  <section className={card}>
    <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
      <div>
        <h2 className="text-base font-extrabold text-slate-900">{title}</h2>
        <p className="text-xs font-medium text-slate-500">{hint}</p>
      </div>
      {scope !== 'all' && (
        <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700">
          <input type="checkbox" className="h-4 w-4 accent-blue-600" checked={overridden} onChange={(e) => onToggleOverride(e.target.checked)} />
          Different for {TABS.find((t) => t.key === scope)?.label}
        </label>
      )}
    </div>
    {scope !== 'all' && !overridden ? (
      <p className="rounded-xl bg-slate-50 px-3 py-2.5 text-xs font-semibold text-slate-600">{TABS.find((t) => t.key === scope)?.label} uses the common version (&quot;All carts&quot;). Tick the box above to give it its own.</p>
    ) : children}
  </section>
);

const ShoppingListPdf = () => {
  const [defaults, setDefaults] = useState(null);
  const [cfg, setCfg] = useState(null);
  const [scope, setScope] = useState('all');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [preview, setPreview] = useState('');
  const [previewError, setPreviewError] = useState('');
  const [imageWarning, setImageWarning] = useState('');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data, error: err } = await settingsApi.getAll();
      if (cancelled) return;
      if (err || !data?.defaults?.shoppingListPdf) setError(err || 'Could not load the shopping list settings');
      else {
        setDefaults(data.defaults.shoppingListPdf);
        setCfg(complete(data.defaults.shoppingListPdf, data.settings?.shoppingListPdf));
      }
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, []);

  // The preview is drawn by the same code that makes the real PDF, so what you see is what customers get.
  useEffect(() => {
    if (!cfg) return undefined;
    const t = setTimeout(async () => {
      try {
        try { await document.fonts?.ready; } catch { /* fonts API unavailable */ }
        const tab = scope === 'all' ? null : scope;
        const { images, failed } = await loadPdfImages(cfg, tab);
        const [first] = renderShoppingListPages({ items: SAMPLE_ITEMS, bill: SAMPLE_BILL, settings: cfg, tab, cartLabel: CART_LABEL[tab || 'mithilakart'], images });
        setPreview(first.toDataURL('image/png'));
        setPreviewError('');
        setImageWarning(failed.length ? `${failed.length} image${failed.length === 1 ? '' : 's'} could not be loaded, so ${failed.length === 1 ? 'it is' : 'they are'} left out of the PDF. Upload again.` : '');
      } catch {
        setPreviewError('Could not draw the preview');
      }
    }, 250);
    return () => clearTimeout(t);
  }, [cfg, scope]);

  const layer = useMemo(() => (cfg && scope !== 'all' ? cfg.tabs[scope] || {} : null), [cfg, scope]);

  // Read/write one part (common value when scope is "all", the cart's own override otherwise).
  const partValue = (key) => (scope === 'all' ? cfg[key] : layer?.[key]);
  const setPart = (key, value) => setCfg((c) => {
    const next = clone(c);
    if (scope === 'all') next[key] = value;
    else { next.tabs[scope] = { ...(next.tabs[scope] || {}), [key]: value }; }
    return next;
  });
  const toggleOverride = (key) => (on) => setCfg((c) => {
    const next = clone(c);
    const o = { ...(next.tabs[scope] || {}) };
    if (on) o[key] = clone(c[key]); else delete o[key];
    if (Object.keys(o).length) next.tabs[scope] = o; else delete next.tabs[scope];
    return next;
  });

  const problem = () => {
    if (!cfg) return '';
    const all = [...cfg.headerLines, ...cfg.footerLines, ...Object.values(cfg.tabs).flatMap((t) => [...(t.headerLines || []), ...(t.footerLines || [])])];
    if (all.some((l) => isImage(l) && !l.url)) return 'Upload a picture for every image, or remove the empty image box.';
    return all.some((l) => !isImage(l) && l.color && !HEX.test(l.color)) ? 'Fix the highlighted colours (use #RRGGBB) before saving.' : '';
  };

  const save = async () => {
    const p = problem();
    if (p) { toast.error(p); return; }
    setSaving(true);
    // Lines left empty are not printed; drop them so the saved list is clean.
    const dropEmpty = (list) => list.filter((l) => (isImage(l) ? !!l.url : l.text.trim()));
    const payload = clone(cfg);
    payload.headerLines = dropEmpty(payload.headerLines);
    payload.footerLines = dropEmpty(payload.footerLines);
    Object.values(payload.tabs).forEach((t) => {
      if (t.headerLines) t.headerLines = dropEmpty(t.headerLines);
      if (t.footerLines) t.footerLines = dropEmpty(t.footerLines);
    });
    const { error: err } = await settingsApi.update({ shoppingListPdf: payload });
    setSaving(false);
    if (err) toast.error(err);
    else { setCfg(payload); toast.success('Saved — new shopping list PDFs use this within a minute'); }
  };

  const reset = () => {
    if (!window.confirm('Reset the shopping list PDF to the standard version?')) return;
    setCfg(complete(defaults, null));
    toast('Reset — press Save to apply');
  };

  if (loading) return <div className="flex items-center gap-2 p-10 text-slate-500"><Loader2 className="animate-spin" size={18} /> Loading…</div>;
  if (error) return <div className="m-6 rounded-xl border border-red-100 bg-red-50 p-4 text-sm font-bold text-red-600">{error}</div>;

  const disclaimer = partValue('disclaimer') || cfg.disclaimer;

  return (
    <div className="space-y-6 pb-24">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">Shopping List PDF</h1>
          <p className="mt-1 max-w-2xl text-sm font-medium text-slate-500">
            What customers get from Cart → ⋮ → Download Shopping List. Products, prices, totals and the cart name come from the customer&apos;s cart.
            The title, extra lines, disclaimer and what is shown are set here.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={reset} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50"><RotateCcw size={14} /> Reset</button>
          <button type="button" onClick={save} disabled={saving} className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white shadow disabled:opacity-60">{saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} Save changes</button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Apply to">
        {[{ key: 'all', label: 'All carts' }, ...TABS].map((t) => (
          <button key={t.key} type="button" role="tab" aria-selected={scope === t.key} onClick={() => setScope(t.key)} className={`rounded-full px-3.5 py-1.5 text-xs font-bold ${scope === t.key ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600'}`}>{t.label}</button>
        ))}
        <span className="ml-1 text-[11px] font-medium text-slate-500">Header, footer and disclaimer can differ per cart. Title and switches are common.</span>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <section className={card}>
            <h2 className="text-base font-extrabold text-slate-900">Title</h2>
            <p className="mb-3 text-xs font-medium text-slate-500">Big heading at the top of the PDF. Leave empty for no heading.</p>
            <input aria-label="PDF title" maxLength={80} value={cfg.title} onChange={(e) => setCfg((c) => ({ ...c, title: e.target.value }))} className={field} placeholder="Mithilakart — Shopping List" />
          </section>

          <Part title="Header lines" hint="Text, a logo or a banner. Images placed first print above the title; everything after goes under it, in this order." scope={scope} overridden={!!layer?.headerLines} onToggleOverride={toggleOverride('headerLines')}>
            <LinesEditor name="Header" lines={partValue('headerLines') || []} onChange={(v) => setPart('headerLines', v)} addLabel="Add text line" placeholder="e.g. 100% Safe Payments" />
          </Part>

          <Part title="Footer lines" hint="Text, a logo or a banner printed at the bottom of every page, above the page number." scope={scope} overridden={!!layer?.footerLines} onToggleOverride={toggleOverride('footerLines')}>
            <LinesEditor name="Footer" lines={partValue('footerLines') || []} onChange={(v) => setPart('footerLines', v)} addLabel="Add text line" placeholder="e.g. Thank you for shopping with Mithilakart" />
          </Part>

          <Part title="Disclaimer" hint="Printed under the totals." scope={scope} overridden={!!layer?.disclaimer} onToggleOverride={toggleOverride('disclaimer')}>
            <label className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-700">
              <input type="checkbox" className="h-4 w-4 accent-blue-600" checked={disclaimer.enabled !== false} onChange={(e) => setPart('disclaimer', { ...disclaimer, enabled: e.target.checked })} /> Show disclaimer
            </label>
            <textarea aria-label="Disclaimer text" rows={4} maxLength={600} value={disclaimer.text || ''} onChange={(e) => setPart('disclaimer', { ...disclaimer, text: e.target.value })} className={field} />
            <p className="mt-1 text-right text-[11px] text-slate-400">{(disclaimer.text || '').length}/600</p>
          </Part>

          <section className={card}>
            <h2 className="text-base font-extrabold text-slate-900">What to show</h2>
            <p className="mb-3 text-xs font-medium text-slate-500">Product names, quantities and prices are always printed.</p>
            <div className="grid gap-2 md:grid-cols-2">
              {SHOW_FLAGS.map(([k, label, hint]) => (
                <label key={k} className="flex items-start gap-2.5 rounded-xl border border-slate-200/70 bg-slate-50 px-3 py-2.5">
                  <input type="checkbox" className="mt-0.5 h-4 w-4 accent-blue-600" checked={cfg.show[k] !== false} onChange={(e) => setCfg((c) => ({ ...c, show: { ...c.show, [k]: e.target.checked } }))} />
                  <span><span className="block text-sm font-bold text-slate-800">{label}</span><span className="block text-[11px] text-slate-500">{hint}</span></span>
                </label>
              ))}
            </div>
          </section>
        </div>

        <aside className="xl:sticky xl:top-4 xl:self-start">
          <div className={card}>
            <h2 className="mb-3 text-center text-sm font-extrabold text-slate-900">Preview — {scope === 'all' ? 'All carts' : TABS.find((t) => t.key === scope)?.label}</h2>
            {previewError ? <p className="text-center text-xs font-bold text-red-600">{previewError}</p> : preview ? (
              <img src={preview} alt="Shopping list PDF preview" data-testid="pdf-preview" className="w-full rounded-lg border border-slate-200 shadow-sm" />
            ) : <div className="flex h-60 items-center justify-center text-slate-400"><Loader2 className="animate-spin" size={18} /></div>}
            {imageWarning && <p className="mt-2 rounded-lg bg-amber-50 px-2.5 py-1.5 text-center text-[11px] font-bold text-amber-700" data-testid="pdf-image-warning">{imageWarning}</p>}
            <p className="mt-3 text-center text-[11px] text-slate-500">Sample products. The real PDF uses the customer&apos;s cart.</p>
          </div>
        </aside>
      </div>
    </div>
  );
};

export default ShoppingListPdf;
