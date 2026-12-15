import { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, ImagePlus, Loader2, RotateCcw, Save, Type, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { settingsApi } from '../../services/api';
import { loadPdfImages, renderShoppingListPages, upgradeLegacyBanners } from '../../../user/utils/shoppingListPdf';
import { uploadCmsImage } from '../../../../shared/services/uploadService';
import { getImageUrl } from '../../../../shared/utils/imageUtils';

const TABS = [
  { key: 'mithilakart', label: 'Mithilakart' },
  { key: 'quick_shop', label: 'Quick Shop' },
  { key: 'mithilak', label: 'Mithilak' },
  { key: 'groceries_fresh', label: 'Fresh & Groceries' },
];
const CART_LABEL = { mithilakart: 'Mithilakart Cart', quick_shop: 'Quick Shop Cart', mithilak: 'Mithilak Cart', groceries_fresh: 'Fresh & Groceries Cart' };
const tabLabel = (key) => (key === 'all' ? 'All carts' : TABS.find((t) => t.key === key)?.label || key);

// What the printed list can show or hide (the product rows themselves are always printed).
const LIST_FLAGS = [
  ['sourceCart', 'Cart name', 'e.g. "Quick Shop Cart"'],
  ['generatedAt', 'Date & time', 'When the list was downloaded'],
  ['itemCount', 'Item count', 'e.g. "3 items"'],
  ['availability', 'Stock column', 'In Stock / Out of Stock next to each product'],
  ['totals', 'Subtotal & total', 'Under the product list'],
];

const MAX_LINES = 8;
const MAX_LINE_LENGTH = 200;
const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;
const clone = (v) => JSON.parse(JSON.stringify(v));
const newLine = () => ({ type: 'text', text: '', size: 'md', bold: false, align: 'left', color: '' });
const isImage = (l) => l?.type === 'image';
const IMAGE_SIZE_LABEL = { banner: 'Banner — full width', lg: 'Large', md: 'Medium', sm: 'Small (logo)' };
const MAX_IMAGE_MB = 5;
const PART_KEYS = ['title', 'headerBanner', 'headerLines', 'footerLines', 'footerBanner', 'disclaimer', 'show'];

const SAMPLE_ITEMS = [
  { name: 'Sample product — Kajal (Black)', qty: 2, price: 120, stock: 10 },
  { name: 'Sample product — Basmati Rice 5 kg', qty: 1, price: 640, stock: 4 },
  { name: 'Sample product — Out of stock item', qty: 1, price: 99, stock: 0 },
];
const SAMPLE_BILL = { subtotal: 979, total: 979 };

const card = 'rounded-3xl border border-slate-200/70 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,.04),0_8px_24px_-12px_rgba(15,23,42,.12)]';
const field = 'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-800 outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-200';

/** Saved value over the server defaults. Old image lines that were really the banner move into the banner slots. */
function complete(defaults, saved) {
  const d = clone(defaults);
  const s = upgradeLegacyBanners(saved && typeof saved === 'object' ? clone(saved) : {});
  const tabs = {};
  Object.entries(s.tabs || {}).forEach(([k, v]) => { if (v && typeof v === 'object') tabs[k] = upgradeLegacyBanners(v); });
  return {
    title: 'title' in s ? s.title : d.title,
    headerBanner: 'headerBanner' in s ? (s.headerBanner || null) : (d.headerBanner || null),
    headerLines: Array.isArray(s.headerLines) ? s.headerLines : d.headerLines,
    footerLines: Array.isArray(s.footerLines) ? s.footerLines : d.footerLines,
    footerBanner: 'footerBanner' in s ? (s.footerBanner || null) : (d.footerBanner || null),
    disclaimer: { ...d.disclaimer, ...(s.disclaimer || {}) },
    show: { ...d.show, ...(s.show || {}) },
    tabs,
  };
}

/** One full-width banner (top or bottom of the page): upload, see it, replace or remove it. */
const BannerPicker = ({ name, value, onChange, edge }) => {
  const input = useRef(null);
  const [busy, setBusy] = useState(false);
  const pick = async (file) => {
    if (!file) return;
    if (!/^image\/(png|jpe?g|webp)$/i.test(file.type)) { toast.error('Use a PNG, JPG or WEBP image'); return; }
    if (file.size > MAX_IMAGE_MB * 1024 * 1024) { toast.error(`Image must be under ${MAX_IMAGE_MB} MB`); return; }
    setBusy(true);
    try { onChange({ url: await uploadCmsImage(file) }); }
    catch (e) { toast.error(e?.message || 'Image upload failed'); }
    finally { setBusy(false); if (input.current) input.current.value = ''; }
  };
  return (
    <div className="space-y-3">
      {value?.url ? (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50" data-testid={`${name}-preview`}>
          <img src={getImageUrl(value.url)} alt={`${name} banner`} className="block w-full" />
        </div>
      ) : (
        <div className="flex h-20 items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 text-xs font-semibold text-slate-500">No banner — nothing is printed here</div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" aria-label={`${name} banner file`} onChange={(e) => pick(e.target.files?.[0])} />
        <button type="button" disabled={busy} onClick={() => input.current?.click()} data-testid={`${name}-upload`} className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-[11px] font-bold text-white disabled:opacity-60">
          {busy ? <Loader2 size={13} className="animate-spin" /> : <ImagePlus size={13} />} {value?.url ? 'Replace banner' : 'Upload banner'}
        </button>
        {value?.url && (
          <button type="button" onClick={() => onChange(null)} data-testid={`${name}-remove`} className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 py-2 text-[11px] font-bold text-rose-600">
            <X size={13} /> Remove
          </button>
        )}
      </div>
      <p className="text-[11px] font-medium text-slate-500">
        Prints edge to edge, left to right, touching the {edge} of the page. Best size: a wide picture, about <b>1800 × 450 px</b> (4:1). PNG, JPG or WEBP, up to {MAX_IMAGE_MB} MB. Never cropped.
      </p>
    </div>
  );
};

/** An older small logo / picture line (kept so nothing is lost): size, alignment, replace. New banners use the banner boxes above. */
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
          {line.url ? <img src={getImageUrl(line.url)} alt={`${name} picture ${i + 1}`} className="max-h-full max-w-full object-contain" /> : <ImagePlus size={20} className="text-slate-300" />}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold text-slate-700">Picture</p>
          <p className="text-[11px] text-slate-500">Printed inside the page margins, at the size you choose.</p>
        </div>
        <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" aria-label={`${name} picture ${i + 1} file`} onChange={(e) => pick(e.target.files?.[0])} />
        <button type="button" disabled={busy} onClick={() => input.current?.click()} className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-[11px] font-bold text-white disabled:opacity-60">
          {busy ? <Loader2 size={13} className="animate-spin" /> : <ImagePlus size={13} />} {line.url ? 'Replace' : 'Upload'}
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <select aria-label={`${name} picture ${i + 1} size`} value={line.size || 'banner'} onChange={(e) => set(i, { size: e.target.value })} className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-bold text-slate-700">
          {Object.entries(IMAGE_SIZE_LABEL).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
        </select>
        <div className="inline-flex overflow-hidden rounded-lg border border-slate-200 bg-white" role="group" aria-label={`${name} picture ${i + 1} alignment`}>
          {['left', 'center', 'right'].map((a) => (
            <button key={a} type="button" aria-pressed={(line.align || 'center') === a} onClick={() => set(i, { align: a })} className={`px-2.5 py-1.5 text-xs font-bold capitalize ${(line.align || 'center') === a ? 'bg-slate-900 text-white' : 'text-slate-600'}`}>{a}</button>
          ))}
        </div>
      </div>
    </>
  );
};

/** Editable list of text lines (older pictures that were saved among them are still shown, and can be removed). */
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
      {lines.length === 0 && <p className="rounded-xl border border-dashed border-slate-200 px-3 py-3 text-xs font-medium text-slate-500">No text lines. Nothing is printed here.</p>}
      {lines.map((l, i) => {
        const badColour = !isImage(l) && l.color && !HEX.test(l.color);
        const mover = (
          <span className="ml-auto inline-flex gap-1">
            <button type="button" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)} className="rounded-lg border border-slate-200 bg-white p-1.5 disabled:opacity-30"><ArrowUp size={14} /></button>
            <button type="button" aria-label="Move down" disabled={i === lines.length - 1} onClick={() => move(i, 1)} className="rounded-lg border border-slate-200 bg-white p-1.5 disabled:opacity-30"><ArrowDown size={14} /></button>
            <button type="button" aria-label={`Remove ${name} ${isImage(l) ? 'picture' : 'line'} ${i + 1}`} onClick={() => onChange(lines.filter((_, j) => j !== i))} className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50"><X size={15} /></button>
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
        {lines.length >= MAX_LINES && <span className="self-center text-[11px] font-semibold text-slate-500">(max {MAX_LINES})</span>}
      </div>
    </div>
  );
};

/** One numbered part of the page, listed in the order it prints (top to bottom). */
const Step = ({ n, title, where, hint, children, testId }) => (
  <section className={card} data-testid={testId}>
    <div className="mb-3 flex flex-wrap items-start gap-3">
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-black text-white">{n}</span>
      <div className="min-w-0 flex-1">
        <h2 className="text-base font-extrabold text-slate-900">{title}</h2>
        <p className="text-xs font-medium text-slate-500">{hint}</p>
      </div>
      <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-slate-600">{where}</span>
    </div>
    {children}
  </section>
);

const Switch = ({ checked, onChange, label, hint, testId }) => (
  <label className="flex items-start gap-2.5 rounded-xl border border-slate-200/70 bg-slate-50 px-3 py-2.5">
    <input type="checkbox" data-testid={testId} className="mt-0.5 h-4 w-4 accent-blue-600" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    <span><span className="block text-sm font-bold text-slate-800">{label}</span>{hint && <span className="block text-[11px] text-slate-500">{hint}</span>}</span>
  </label>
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
  const [tallWarning, setTallWarning] = useState('');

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
        const { images, failed, tall } = await loadPdfImages(cfg, tab);
        const [first] = renderShoppingListPages({ items: SAMPLE_ITEMS, bill: SAMPLE_BILL, settings: cfg, tab, cartLabel: CART_LABEL[tab || 'mithilakart'], images });
        setPreview(first.toDataURL('image/png'));
        setPreviewError('');
        setImageWarning(failed.length ? `${failed.length} image${failed.length === 1 ? '' : 's'} could not be loaded, so ${failed.length === 1 ? 'it is' : 'they are'} left out of the PDF. Upload again.` : '');
        setTallWarning(tall.length ? 'A banner is too tall to reach both edges of the page. Use a wider picture (about 4:1, for example 1800 × 450 px).' : '');
      } catch {
        setPreviewError('Could not draw the preview');
      }
    }, 250);
    return () => clearTimeout(t);
  }, [cfg, scope]);

  const layer = cfg && scope !== 'all' ? cfg.tabs[scope] || null : null;
  const isCustom = scope === 'all' || !!layer;
  const customTabs = cfg ? Object.keys(cfg.tabs) : [];

  // Read / write one part of the design: the default one ("All carts") or this cart's own copy.
  const val = (key) => {
    if (scope === 'all' || !layer) return cfg[key];
    if (key === 'show') return { ...cfg.show, ...(layer.show || {}) };
    return key in layer ? layer[key] : cfg[key];
  };
  const setVal = (key, value) => setCfg((c) => {
    const next = clone(c);
    if (scope === 'all') next[key] = value;
    else next.tabs[scope] = { ...(next.tabs[scope] || {}), [key]: value };
    return next;
  });
  const setShow = (k, v) => setVal('show', { ...val('show'), [k]: v });

  // A cart either follows the default design or has its own full copy of it.
  const customise = () => setCfg((c) => {
    const next = clone(c);
    const copy = {};
    PART_KEYS.forEach((k) => { copy[k] = clone(c[k]); });
    next.tabs[scope] = copy;
    return next;
  });
  const useDefault = () => {
    if (!window.confirm(`${tabLabel(scope)} will follow the default design again. Its own banners, lines and text are removed when you save.`)) return;
    setCfg((c) => { const next = clone(c); delete next.tabs[scope]; return next; });
  };

  const problem = () => {
    if (!cfg) return '';
    const layers = [cfg, ...Object.values(cfg.tabs)];
    const lines = layers.flatMap((l) => [...(l.headerLines || []), ...(l.footerLines || [])]);
    if (lines.some((l) => isImage(l) && !l.url)) return 'Upload a picture for every picture line, or remove the empty one.';
    return lines.some((l) => !isImage(l) && l.color && !HEX.test(l.color)) ? 'Fix the highlighted colours (use #RRGGBB) before saving.' : '';
  };

  const save = async () => {
    const p = problem();
    if (p) { toast.error(p); return; }
    setSaving(true);
    // Lines left empty are not printed; drop them so the saved list is clean.
    const dropEmpty = (list) => list.filter((l) => (isImage(l) ? !!l.url : l.text.trim()));
    const tidy = (o) => {
      if (o.headerLines) o.headerLines = dropEmpty(o.headerLines);
      if (o.footerLines) o.footerLines = dropEmpty(o.footerLines);
      ['headerBanner', 'footerBanner'].forEach((k) => { if (k in o) o[k] = o[k]?.url ? { url: o[k].url } : null; });
    };
    const payload = clone(cfg);
    tidy(payload);
    Object.values(payload.tabs).forEach(tidy);
    const { error: err } = await settingsApi.update({ shoppingListPdf: payload });
    setSaving(false);
    if (err) toast.error(err);
    else { setCfg(payload); toast.success('Saved — new shopping list PDFs use this within a minute'); }
  };

  const reset = () => {
    if (!window.confirm('Reset the shopping list PDF (every cart) to the standard version?')) return;
    setCfg(complete(defaults, null));
    setScope('all');
    toast('Reset — press Save to apply');
  };

  if (loading) return <div className="flex items-center gap-2 p-10 text-slate-500"><Loader2 className="animate-spin" size={18} /> Loading…</div>;
  if (error) return <div className="m-6 rounded-xl border border-red-100 bg-red-50 p-4 text-sm font-bold text-red-600">{error}</div>;

  const disclaimer = isCustom ? val('disclaimer') : cfg.disclaimer;
  const show = isCustom ? val('show') : cfg.show;

  return (
    <div className="space-y-6 pb-24">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">Shopping List PDF</h1>
          <p className="mt-1 max-w-2xl text-sm font-medium text-slate-500">
            The PDF a customer downloads from their cart (Cart → ⋮ → Download Shopping List). The products, quantities, prices and totals
            fill in <b>automatically</b> from the customer&apos;s cart. Here you only choose the banners, heading and notes around them.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={reset} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50"><RotateCcw size={14} /> Reset all</button>
          <button type="button" onClick={save} disabled={saving} data-testid="pdf-save" className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white shadow disabled:opacity-60">{saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} Save changes</button>
        </div>
      </div>

      {/* Which cart am I editing? */}
      <section className={card} data-testid="pdf-scope">
        <h2 className="text-sm font-extrabold uppercase tracking-wide text-slate-500">Which cart are you editing?</h2>
        <div className="mt-3 flex flex-wrap items-center gap-2" role="tablist" aria-label="Cart to edit">
          {[{ key: 'all', label: 'All carts (default design)' }, ...TABS].map((t) => (
            <button key={t.key} type="button" role="tab" aria-selected={scope === t.key} data-testid={`pdf-scope-${t.key}`} onClick={() => setScope(t.key)} className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold ${scope === t.key ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}>
              {t.label}
              {t.key !== 'all' && customTabs.includes(t.key) && <span className={`rounded-full px-1.5 py-0.5 text-[9px] font-black uppercase ${scope === t.key ? 'bg-white/20 text-white' : 'bg-blue-100 text-blue-700'}`}>Own design</span>}
            </button>
          ))}
        </div>
        <div className="mt-3 rounded-xl bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-700" data-testid="pdf-scope-note">
          {scope === 'all' && <>This is the <b>default design</b>. Every cart uses it, unless you give that cart its own design (pick the cart above).</>}
          {scope !== 'all' && !layer && (
            <div className="flex flex-wrap items-center gap-3">
              <span><b>{tabLabel(scope)}</b> uses the default design. To give it different banners or text, make its own copy:</span>
              <button type="button" onClick={customise} data-testid="pdf-customise" className="rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-bold text-white">Customise {tabLabel(scope)}</button>
            </div>
          )}
          {scope !== 'all' && layer && (
            <div className="flex flex-wrap items-center gap-3">
              <span><b>{tabLabel(scope)}</b> has its <b>own design</b>. What you change below affects only this cart.</span>
              <button type="button" onClick={useDefault} data-testid="pdf-use-default" className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700">Use the default design instead</button>
            </div>
          )}
        </div>
      </section>

      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <div className="space-y-5">
          {isCustom ? (
            <>
              <Step n={1} title="Top banner" where="Top of page" testId="pdf-step-header-banner" hint="A picture across the very top of the first page, edge to edge. Optional.">
                <BannerPicker name="header" edge="top" value={val('headerBanner')} onChange={(v) => setVal('headerBanner', v)} />
              </Step>

              <Step n={2} title="Heading and notes" where="Under the banner" testId="pdf-step-title" hint="The big heading, then optional lines of text under it.">
                <label className="mb-1 block text-xs font-bold text-slate-600" htmlFor="pdf-title">Heading</label>
                <input id="pdf-title" aria-label="PDF title" maxLength={80} value={val('title') ?? ''} onChange={(e) => setVal('title', e.target.value)} className={field} placeholder="Mithilakart — Shopping List" />
                <p className="mb-4 mt-1 text-[11px] text-slate-500">Leave empty for no heading.</p>
                <p className="mb-2 text-xs font-bold text-slate-600">Notes under the heading (optional)</p>
                <LinesEditor name="Header" lines={val('headerLines') || []} onChange={(v) => setVal('headerLines', v)} addLabel="Add a line of text" placeholder="e.g. 100% Safe Payments" />
              </Step>

              <Step n={3} title="Product list" where="Automatic" testId="pdf-step-list" hint="Product names, quantities and prices are always printed from the cart. Choose the extras:">
                <div className="grid gap-2 md:grid-cols-2">
                  {LIST_FLAGS.map(([k, label, hint]) => (
                    <Switch key={k} testId={`pdf-show-${k}`} checked={show[k] !== false} onChange={(v) => setShow(k, v)} label={label} hint={hint} />
                  ))}
                </div>
              </Step>

              <Step n={4} title="Disclaimer" where="Under the totals" testId="pdf-step-disclaimer" hint="A small note printed under the totals.">
                <label className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-700">
                  <input type="checkbox" className="h-4 w-4 accent-blue-600" checked={disclaimer.enabled !== false} onChange={(e) => setVal('disclaimer', { ...disclaimer, enabled: e.target.checked })} /> Show disclaimer
                </label>
                <textarea aria-label="Disclaimer text" rows={4} maxLength={600} value={disclaimer.text || ''} onChange={(e) => setVal('disclaimer', { ...disclaimer, text: e.target.value })} className={field} />
                <p className="mt-1 text-right text-[11px] text-slate-400">{(disclaimer.text || '').length}/600</p>
              </Step>

              <Step n={5} title="Footer text" where="Bottom of every page" testId="pdf-step-footer" hint="Lines of text near the bottom of every page, above the bottom banner.">
                <LinesEditor name="Footer" lines={val('footerLines') || []} onChange={(v) => setVal('footerLines', v)} addLabel="Add a line of text" placeholder="e.g. Thank you for shopping with Mithilakart" />
                <div className="mt-3">
                  <Switch testId="pdf-show-pageNumbers" checked={show.pageNumbers !== false} onChange={(v) => setShow('pageNumbers', v)} label="Page numbers" hint={'"Page 1 of 2" at the bottom of every page'} />
                </div>
              </Step>

              <Step n={6} title="Bottom banner" where="Very bottom" testId="pdf-step-footer-banner" hint="A picture across the very bottom of every page, edge to edge. Optional.">
                <BannerPicker name="footer" edge="bottom" value={val('footerBanner')} onChange={(v) => setVal('footerBanner', v)} />
              </Step>
            </>
          ) : (
            <div className={`${card} text-sm font-semibold text-slate-600`}>
              Showing the default design in the preview. Press <b>Customise {tabLabel(scope)}</b> above to change its banners, heading, notes and footer separately from the other carts.
            </div>
          )}
        </div>

        <aside className="xl:sticky xl:top-4 xl:self-start">
          <div className={card}>
            <h2 className="mb-3 text-center text-sm font-extrabold text-slate-900">Preview — {tabLabel(scope)}{scope !== 'all' && !layer ? ' (default design)' : ''}</h2>
            {previewError ? <p className="text-center text-xs font-bold text-red-600">{previewError}</p> : preview ? (
              <img src={preview} alt="Shopping list PDF preview" data-testid="pdf-preview" className="w-full rounded-lg border border-slate-200 shadow-sm" />
            ) : <div className="flex h-60 items-center justify-center text-slate-400"><Loader2 className="animate-spin" size={18} /></div>}
            {imageWarning && <p className="mt-2 rounded-lg bg-amber-50 px-2.5 py-1.5 text-center text-[11px] font-bold text-amber-700" data-testid="pdf-image-warning">{imageWarning}</p>}
            {tallWarning && <p className="mt-2 rounded-lg bg-amber-50 px-2.5 py-1.5 text-center text-[11px] font-bold text-amber-700" data-testid="pdf-tall-warning">{tallWarning}</p>}
            <p className="mt-3 text-center text-[11px] text-slate-500">Sample products. The real PDF uses the customer&apos;s cart.</p>
          </div>
        </aside>
      </div>
    </div>
  );
};

export default ShoppingListPdf;
