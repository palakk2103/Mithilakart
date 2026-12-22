import { useEffect, useState } from 'react';
import { ImagePlus, Loader2, Save, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { settingsApi } from '../../services/api';
import { uploadCmsImage } from '../../../../shared/services/uploadService';
import { refreshPublicConfig } from '../../../../shared/config/publicConfig';
import { clearPublicCache } from '../../../../shared/api/publicCache';
import { TAB_KEYS, TAB_LABELS } from '../../../../shared/theme/tabThemes';
import { getImageUrl, DEFAULT_PRODUCT_IMAGE } from '../../../../shared/utils/imageUtils';
import MithilaProductCard from '../../../user/components/common/MithilaProductCard';

// Same defaults and limits as the server (backend/src/constants/productCardFrames.js).
const SPACING = { padTop: 19, padSide: 10, padBottom: 17 };
const EMPTY = { enabled: false, imageUrl: '', fit: 'smart', ...SPACING };
const FITS = [
  { value: 'smart', label: 'Smart', hint: 'Top and bottom designs keep their shape; only the plain middle stretches. Best for arch / ornament frames.' },
  { value: 'stretch', label: 'Stretch', hint: 'Whole picture is stretched to the card. Good for simple borders.' },
  { value: 'cover', label: 'Fill', hint: 'Picture fills the card; edges may be cut. Good for plain textures.' },
];
const SLIDERS = [
  { key: 'padTop', label: 'Space at top', max: 45 },
  { key: 'padSide', label: 'Space at sides', max: 30 },
  { key: 'padBottom', label: 'Space at bottom', max: 45 },
];
const clone = (v) => JSON.parse(JSON.stringify(v));
const MAX_BYTES = 6 * 1024 * 1024;

const normalize = (saved) => Object.fromEntries(TAB_KEYS.map((k) => [k, { ...EMPTY, ...(saved?.[k] || {}) }]));

// Sample product for the preview only (never saved).
const SAMPLE = {
  id: 'frame-sample',
  title: 'Sample product name',
  brand: 'MITHILAKART',
  image: DEFAULT_PRODUCT_IMAGE,
  price: 499,
  mrp: 599,
  discount: '17% OFF',
  rating: 4.5,
};

function FrameBox({ tab, value, onChange }) {
  const [busy, setBusy] = useState(false);

  const onFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!/^image\/(png|jpe?g|webp)$/i.test(file.type)) { toast.error('Please choose a PNG, WebP or JPG picture'); return; }
    if (file.size > MAX_BYTES) { toast.error('Picture is too big (max 6 MB). Please use a smaller file.'); return; }
    setBusy(true);
    try {
      const url = await uploadCmsImage(file);
      onChange({ ...value, enabled: true, imageUrl: url });
      if (file.size > 150 * 1024) toast(`Picture is ${Math.round(file.size / 1024)} KB. Under 150 KB makes cards load faster.`, { icon: '⚠️' });
    } catch (err) {
      toast.error(err?.message || 'Upload failed. Please try again.');
    } finally { setBusy(false); }
  };

  const has = Boolean(value.imageUrl);
  return (
    <section className="rounded-3xl border border-slate-200/70 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,.04)]" data-testid={`frame-box-${tab}`}>
      <div className="flex items-center justify-between gap-3 mb-4">
        <h2 className="text-base font-extrabold text-slate-900">{TAB_LABELS[tab]}</h2>
        <label className={`flex items-center gap-2 text-xs font-bold ${has ? 'text-slate-700' : 'text-slate-300'}`}>
          Show on cards
          <input
            type="checkbox"
            role="switch"
            aria-label={`${TAB_LABELS[tab]} show frame`}
            disabled={!has}
            checked={has && value.enabled}
            onChange={(e) => onChange({ ...value, enabled: e.target.checked })}
            className="h-4 w-4 accent-slate-900"
          />
        </label>
      </div>

      {/* One column on phones (preview above, settings full width); side by side when there is room. */}
      <div className="grid grid-cols-1 sm:grid-cols-[150px_minmax(0,1fr)] gap-4 items-start">
        <div className="pointer-events-none w-[150px] justify-self-center sm:justify-self-start" aria-hidden="true" data-testid={`frame-preview-${tab}`}>
          <MithilaProductCard
            product={SAMPLE}
            frame={has && value.enabled ? value : null}
            variant={tab === 'mithilak' ? 'mithilak' : 'default'}
            testId={`frame-sample-${tab}`}
          />
        </div>
        <div className="space-y-3 min-w-0">
          {has && (
            <div className="w-20 aspect-[3/4] rounded-lg overflow-hidden border border-slate-200 bg-slate-50">
              <img src={getImageUrl(value.imageUrl)} alt={`${TAB_LABELS[tab]} frame`} className="w-full h-full object-cover" />
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer">
              {busy ? <Loader2 size={14} className="animate-spin" /> : <ImagePlus size={14} />}
              {has ? 'Change frame' : 'Upload frame'}
              <input type="file" accept="image/png,image/webp,image/jpeg" className="hidden" onChange={onFile} disabled={busy} aria-label={`${TAB_LABELS[tab]} frame picture`} data-testid={`frame-input-${tab}`} />
            </label>
            {has && (
              <button type="button" onClick={() => onChange({ ...EMPTY })} className="inline-flex items-center gap-1 px-3 py-2 rounded-lg text-xs font-bold text-rose-500 hover:bg-rose-50 cursor-pointer" data-testid={`frame-remove-${tab}`}>
                <Trash2 size={14} /> Remove
              </button>
            )}
          </div>
          {has && (
            <div className="space-y-3 pt-1" data-testid={`frame-settings-${tab}`}>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">Picture fit</p>
                <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={`${TAB_LABELS[tab]} picture fit`}>
                  {FITS.map((f) => (
                    <button key={f.value} type="button" role="radio" aria-checked={value.fit === f.value} onClick={() => onChange({ ...value, fit: f.value })}
                      data-testid={`frame-fit-${tab}-${f.value}`}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer ${value.fit === f.value ? 'bg-slate-900 text-white border-slate-900' : 'border-slate-300 text-slate-600 hover:bg-slate-50'}`}>
                      {f.label}
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-slate-500 mt-1">{FITS.find((f) => f.value === value.fit)?.hint}</p>
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Clear space inside the frame</p>
                  <button type="button" onClick={() => onChange({ ...value, ...SPACING })} className="text-[11px] font-bold text-slate-500 hover:text-slate-800 cursor-pointer">Reset</button>
                </div>
                {SLIDERS.map((s) => (
                  <label key={s.key} className="flex items-center gap-2 text-xs text-slate-600 py-0.5">
                    <span className="w-28 flex-shrink-0">{s.label}</span>
                    <input type="range" min={0} max={s.max} step={1} value={value[s.key]} aria-label={`${TAB_LABELS[tab]} ${s.label}`}
                      onChange={(e) => onChange({ ...value, [s.key]: Number(e.target.value) })} className="flex-1 min-w-0 accent-slate-900" data-testid={`frame-${s.key}-${tab}`} />
                    <span className="w-8 text-right font-bold tabular-nums">{value[s.key]}</span>
                  </label>
                ))}
                <p className="text-[11px] text-slate-400 mt-1">Product photo, name and price stay inside this space. Raise it if the frame&apos;s designs touch the product.</p>
              </div>
            </div>
          )}
          <p className="text-[11px] text-slate-500">
            {has ? (value.enabled ? 'Every product card in this section shows this frame.' : 'Frame is off — cards look normal.') : 'No frame — cards look normal.'}
          </p>
        </div>
      </div>
    </section>
  );
}

/**
 * Admin → Product Card Frames. One decorative frame picture per section; every product card
 * of that section uses it as its background. Saved on the server (platform setting
 * `productCardFrames`).
 */
export default function CardFrames() {
  const [form, setForm] = useState(null);
  const [saved, setSaved] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let live = true;
    (async () => {
      const { data, error: err } = await settingsApi.getAll();
      if (!live) return;
      if (err) { setError(err); return; }
      const cur = normalize(data?.settings?.productCardFrames);
      setSaved(cur); setForm(clone(cur));
    })();
    return () => { live = false; };
  }, []);

  if (error) return <div className="p-6 text-sm font-semibold text-rose-600">Could not load the frame settings: {error}</div>;
  if (!form) return <div className="p-6 flex items-center gap-2 text-sm text-slate-500"><Loader2 className="animate-spin" size={16} /> Loading…</div>;

  const dirty = JSON.stringify(form) !== JSON.stringify(saved);

  const save = async () => {
    setSaving(true);
    const { data, error: err } = await settingsApi.update({ productCardFrames: form });
    setSaving(false);
    if (err) { toast.error(err); return; }
    const next = normalize(data?.settings?.productCardFrames || form);
    setSaved(next); setForm(clone(next));
    clearPublicCache();
    refreshPublicConfig({ force: true });
    toast.success('Card frames saved');
  };

  return (
    <div className="max-w-5xl mx-auto p-4 sm:p-6 space-y-5" data-testid="card-frames-page">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900">Product Card Frames</h1>
          <p className="text-sm text-slate-500 mt-1 max-w-2xl">
            Upload a decorative frame for each section. It becomes the background of every product card in that section. Changes show on the preview as you make them; press Save to publish.
          </p>
        </div>
        <button type="button" onClick={save} disabled={!dirty || saving} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-bold disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed" data-testid="frames-save">
          {saving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />} Save
        </button>
      </div>

      <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900" data-testid="frame-guidelines">
        <p className="font-extrabold mb-1">Picture guidelines (for the client)</p>
        <ul className="list-disc pl-5 space-y-0.5 text-[13px]">
          <li>Portrait picture, 3:4 ratio: <strong>900 × 1200 px</strong> or <strong>600 × 800 px</strong>.</li>
          <li>Keep the <strong>middle empty</strong>: put the designs only on the edges, because the product photo, name and price sit in the middle.</li>
          <li>Use <strong>WebP or PNG</strong>, under <strong>150 KB</strong>, so cards load fast.</li>
        </ul>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        {TAB_KEYS.map((tab) => (
          <FrameBox key={tab} tab={tab} value={form[tab]} onChange={(v) => setForm((f) => ({ ...f, [tab]: v }))} />
        ))}
      </div>
    </div>
  );
}
