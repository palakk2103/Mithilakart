import { useEffect, useState } from 'react';
import { Loader2, RotateCcw, Save, Upload, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { settingsApi } from '../../services/api';
import { uploadCmsImage } from '../../../../shared/services/uploadService';
import { refreshPublicConfig } from '../../../../shared/config/publicConfig';
import { clearPublicCache } from '../../../../shared/api/publicCache';
import { PanditPosterCard } from '../../../user/components/purohit/PanditPoster';
import { DEFAULT_CARD_STYLE, SIZE_OPTIONS, mergeCardStyle } from '../../../../features/purohit/cardStyle';
import { POSTER_ASSETS } from '../../../../features/purohit/purohitSeed';
import { inputCls, Field, Toggle, TemplateHelp, btnPrimary, labelCls } from './ui';

const clone = (v) => JSON.parse(JSON.stringify(v));
const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

// Sample card for the live preview (not saved anywhere).
const SAMPLE = {
  ritual: { id: 'sample', name: 'Satyanarayan Puja' },
  pandit: {
    id: 'sample', name: 'Pt. Ramesh Jha', verified: true, available: true, active: true,
    designation: 'Vedic Acharya | Mithila', institution: 'Kashi Vidyapeeth', experienceYears: 12,
    qualifications: 'Shastri in Karmakand\nAcharya in Vedic Studies',
  },
  service: { id: 'sample', price: 2499, mrp: 2999 },
};

/** Colour picker + hex box. */
const ColorField = ({ label, value, onChange }) => {
  const [draft, setDraft] = useState(null); // text being typed; null = show the saved colour
  const commit = (v) => { setDraft(v); if (HEX.test(v.trim())) onChange(v.trim()); };
  return (
    <div>
      <label className={labelCls}>{label}</label>
      <div className="flex items-center gap-2">
        <input type="color" aria-label={`${label} colour`} value={HEX.test(value) && value.length === 7 ? value : '#ffffff'} onChange={(e) => { setDraft(null); onChange(e.target.value.toUpperCase()); }} className="h-10 w-11 flex-shrink-0 cursor-pointer rounded-lg border border-slate-200 bg-white p-1" />
        <input aria-label={`${label} hex`} className={inputCls} value={draft ?? value} onChange={(e) => commit(e.target.value)} onBlur={() => setDraft(null)} />
      </div>
    </div>
  );
};

const SizeField = ({ label, value, onChange }) => (
  <Field label={label}>
    <select aria-label={label} className={inputCls} value={value} onChange={(e) => onChange(e.target.value)}>
      {SIZE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  </Field>
);

const SwitchRow = ({ label, checked, onChange }) => (
  <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-100 bg-white px-3 py-2">
    <span className="text-xs font-bold text-slate-700">{label}</span>
    <Toggle checked={checked} onChange={onChange} label={label} />
  </div>
);

const Group = ({ title, children }) => (
  <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-3 space-y-3">
    <p className="text-xs font-bold text-slate-700">{title}</p>
    {children}
  </div>
);

/**
 * "Card Template Customization": texts, template image and the colours / sizes of the top
 * section of the pandit card. Saved on the server (platform setting `purohitCard`), so every
 * customer sees it. The card on the right previews unsaved edits.
 */
const CardStyleSection = () => {
  const [form, setForm] = useState(null);
  const [saved, setSaved] = useState(null);
  const [defaults, setDefaults] = useState(DEFAULT_CARD_STYLE);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    (async () => {
      const { data, error: err } = await settingsApi.getAll();
      if (!live) return;
      if (err) { setError(err); return; }
      const def = mergeCardStyle(data?.defaults?.purohitCard);
      const cur = mergeCardStyle(data?.settings?.purohitCard);
      setDefaults(def); setSaved(cur); setForm(clone(cur));
    })();
    return () => { live = false; };
  }, []);

  if (error) return <div className="bg-white border border-slate-100 rounded-2xl p-5 text-sm font-semibold text-rose-600">Could not load the card settings: {error}</div>;
  if (!form) return <div className="bg-white border border-slate-100 rounded-2xl p-5 flex items-center gap-2 text-sm text-slate-500"><Loader2 className="animate-spin" size={16} /> Loading card settings…</div>;

  const patch = (group, p) => setForm((f) => ({ ...f, [group]: { ...f[group], ...p } }));
  const dirty = JSON.stringify(form) !== JSON.stringify(saved);

  const onFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    try { const url = await uploadCmsImage(file); setForm((f) => ({ ...f, templateImage: url })); }
    catch (err) { toast.error(err?.message || 'Image upload failed'); }
    finally { setBusy(false); }
  };

  const save = async () => {
    const emptyText = Object.entries(form.texts).find(([, v]) => !String(v).trim());
    if (emptyText) { toast.error('Card texts cannot be empty'); return; }
    setSaving(true);
    const { data, error: err } = await settingsApi.update({ purohitCard: form });
    setSaving(false);
    if (err) { toast.error(err); return; }
    const next = mergeCardStyle(data?.settings?.purohitCard || form);
    setSaved(next); setForm(clone(next));
    clearPublicCache(); // this browser's storefront must show the edit right away
    refreshPublicConfig({ force: true });
    toast.success('Card template saved');
  };

  const reset = () => setForm(clone(defaults));

  return (
    <div className="bg-white border border-slate-100 rounded-2xl p-5 space-y-4" data-testid="card-style-section">
      <div>
        <h3 className="text-sm font-bold text-slate-900">Card Template Customization</h3>
        <p className="text-xs text-slate-500">Edit the pandit card&apos;s texts, template picture and the colours of its top section. Applies to every pandit card for all customers after you save.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_260px] gap-5 items-start">
        <div className="space-y-4 min-w-0">
          <Group title="Card texts (same on every card)">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <Field label="Verified badge text"><input aria-label="Card verified text" className={inputCls} value={form.texts.verified} maxLength={60} onChange={(e) => patch('texts', { verified: e.target.value })} /></Field>
              <Field label="Qualifications heading"><input aria-label="Card qualifications heading" className={inputCls} value={form.texts.qualifications} maxLength={60} onChange={(e) => patch('texts', { qualifications: e.target.value })} /></Field>
              <Field label="Available text"><input aria-label="Card available text" className={inputCls} value={form.texts.available} maxLength={60} onChange={(e) => patch('texts', { available: e.target.value })} /></Field>
              <Field label="Not-available text"><input aria-label="Card not available text" className={inputCls} value={form.texts.unavailable} maxLength={60} onChange={(e) => patch('texts', { unavailable: e.target.value })} /></Field>
              <Field label="Footer line" className="md:col-span-2"><input aria-label="Card footer text" className={inputCls} value={form.texts.footer} maxLength={80} onChange={(e) => patch('texts', { footer: e.target.value })} /></Field>
              <Field label="Price label"><input aria-label="Card price label" className={inputCls} value={form.texts.priceLabel} maxLength={30} onChange={(e) => patch('texts', { priceLabel: e.target.value })} /></Field>
            </div>
          </Group>

          <Group title="Top section — Verified badge">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <SwitchRow label="Show verified badge" checked={form.verified.show} onChange={(show) => patch('verified', { show })} />
              <SwitchRow label="Show tick icon" checked={form.verified.tick} onChange={(tick) => patch('verified', { tick })} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <ColorField label="Badge background" value={form.verified.bg} onChange={(bg) => patch('verified', { bg })} />
              <ColorField label="Badge border" value={form.verified.border} onChange={(border) => patch('verified', { border })} />
              <ColorField label="Badge text colour" value={form.verified.text} onChange={(text) => patch('verified', { text })} />
              <ColorField label="Tick colour" value={form.verified.tickBg} onChange={(tickBg) => patch('verified', { tickBg })} />
            </div>
          </Group>

          <Group title="Top section — Ritual badge, name and designation">
            <div className="grid grid-cols-2 gap-3">
              <ColorField label="Ritual badge – line 1" value={form.badge.line1Color} onChange={(line1Color) => patch('badge', { line1Color })} />
              <ColorField label="Ritual badge – line 2" value={form.badge.line2Color} onChange={(line2Color) => patch('badge', { line2Color })} />
              <SizeField label="Ritual badge size" value={form.badge.size} onChange={(size) => patch('badge', { size })} />
              <div />
              <ColorField label="Pandit name colour" value={form.name.color} onChange={(color) => patch('name', { color })} />
              <SizeField label="Pandit name size" value={form.name.size} onChange={(size) => patch('name', { size })} />
              <ColorField label="Designation colour" value={form.designation.color} onChange={(color) => patch('designation', { color })} />
            </div>
          </Group>

          <Group title="Default template picture (all rituals)">
            <div className="flex gap-3 items-start">
              <div className="w-24 aspect-[555/647] flex-shrink-0 rounded-xl overflow-hidden border border-slate-200 bg-white">
                <img src={form.templateImage || POSTER_ASSETS.template} alt="Template preview" className="w-full h-full object-cover" />
              </div>
              <div className="flex-1 min-w-0 space-y-2">
                <div className="flex flex-wrap gap-2">
                  <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer">
                    {busy ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />} Choose image
                    <input type="file" accept="image/*" className="hidden" onChange={onFile} disabled={busy} aria-label="Card template image" data-testid="card-template-input" />
                  </label>
                  {form.templateImage && (
                    <button type="button" onClick={() => setForm((f) => ({ ...f, templateImage: '' }))} className="inline-flex items-center gap-1 px-3 py-2 rounded-lg text-xs font-bold text-rose-500 hover:bg-rose-50 cursor-pointer"><X size={14} /> Use built-in</button>
                  )}
                </div>
                <p className="text-[11px] text-slate-500">Blank = built-in template. The ribbons, frame and deity are part of this picture, so change their look by uploading a new one. <TemplateHelp /></p>
              </div>
            </div>
          </Group>
        </div>

        <div className="lg:sticky lg:top-4">
          <p className={labelCls}>Live preview</p>
          <div className="max-w-[260px] pointer-events-none" aria-hidden="true" data-testid="card-style-preview">
            <PanditPosterCard listing={SAMPLE} cardStyle={form} compact />
          </div>
        </div>
      </div>

      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" onClick={reset} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"><RotateCcw size={14} /> Reset to default</button>
        <button type="button" onClick={save} disabled={!dirty || saving} className={btnPrimary} data-testid="card-style-save">
          {saving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />} Save card template
        </button>
      </div>
    </div>
  );
};

export default CardStyleSection;
