import { useEffect, useState } from 'react';
import { Loader2, Save } from 'lucide-react';
import toast from 'react-hot-toast';
import { settingsApi } from '../services/api';
import { clearPublicCache } from '../../../shared/api/publicCache';
import { normalizeBox } from '../../../shared/theme/categoryBox';

// `collections`: only MithilaKart shows a second row under a sub-category; the other tabs open a sidebar page.
const SECTIONS = [
  { key: 'mithilakart', label: 'Mithilakart', fallback: 'scroll', collections: true },
  { key: 'mithilak', label: 'Mithilak', fallback: 'grid' },
  { key: 'quickshop', label: 'Quick Shop', fallback: 'grid' },
  { key: 'freshgrocery', label: 'Fresh & Groceries', fallback: 'grid' },
];

const CHOICES = [
  ['scroll', 'Slide', 'One row, swipe sideways'],
  ['grid', 'Same page', '4 in a row, rest below'],
];

const Choice = ({ label, value, onChange, testId }) => (
  <div className="flex items-center justify-between gap-3 flex-wrap py-3" data-testid={testId}>
    <span className="text-sm font-bold text-slate-700">{label}</span>
    <div className="flex gap-2">
      {CHOICES.map(([id, title, note]) => (
        <button
          key={id}
          type="button"
          aria-pressed={value === id}
          onClick={() => onChange(id)}
          data-testid={`${testId}-${id}`}
          className={`w-36 px-3 py-2 rounded-xl border-2 text-left ${value === id ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-600 border-slate-200'}`}
        >
          <span className="block text-xs font-black uppercase tracking-wider">{title}</span>
          <span className={`block text-[10px] font-semibold ${value === id ? 'text-slate-300' : 'text-slate-400'}`}>{note}</span>
        </button>
      ))}
    </div>
  </div>
);

/** Whether each storefront section shows its sub-category tiles as a swipeable row or all on the page. */
const CategoryLayout = () => {
  const [saved, setSaved] = useState(null); // the whole categoryBox setting, as last saved
  const [changes, setChanges] = useState({}); // only what the admin touched: { section: { layout, childLayout } }
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    settingsApi.getAll().then(({ data, error: err }) => {
      if (cancelled) return;
      if (err) setError(err);
      else setSaved(data?.settings?.categoryBox || {});
    });
    return () => { cancelled = true; };
  }, []);

  if (error) return <p className="text-sm font-bold text-rose-600">Could not load the layout settings: {error}</p>;
  if (!saved) return <div className="flex justify-center py-16 text-slate-400"><Loader2 className="animate-spin" /></div>;

  // What customers see today for a section: the saved choice, else the page's own design.
  const shown = (box, fallback) => {
    const b = normalizeBox(box);
    return { layout: b.layout || fallback, childLayout: b.childLayout || b.layout || 'scroll' };
  };
  const merged = (key) => ({ ...normalizeBox(saved[key]), ...changes[key] });
  const dirty = SECTIONS.some(({ key, fallback }) => {
    const before = shown(saved[key], fallback);
    const after = shown(merged(key), fallback);
    return before.layout !== after.layout || before.childLayout !== after.childLayout;
  });
  // Changing the sub-categories must not move the collections along with them, so both are written.
  const set = (key, fallback, field, value) => setChanges((c) => ({ ...c, [key]: { ...shown(merged(key), fallback), [field]: value } }));

  const save = async () => {
    setSaving(true);
    const next = { ...saved };
    Object.keys(changes).forEach((key) => { next[key] = merged(key); });
    const { error: err } = await settingsApi.update({ categoryBox: next });
    setSaving(false);
    if (err) { toast.error(err); return; }
    clearPublicCache();
    setSaved(next);
    setChanges({});
    toast.success('Sub-category layout saved');
  };

  return (
    <div className="space-y-5 max-w-2xl" data-testid="category-layout-admin">
      <div>
        <h1 className="text-xl font-black tracking-tight text-slate-800">Sub-category Layout</h1>
        <p className="text-xs text-slate-500 font-semibold mt-1">How customers see the sub-categories after tapping a main category. Choose for each section.</p>
      </div>

      {SECTIONS.map(({ key, label, fallback, collections }) => {
        const value = shown(merged(key), fallback);
        return (
          <section key={key} className="bg-white border border-slate-200/70 rounded-2xl px-4 py-3">
            <h2 className="text-sm font-black uppercase tracking-widest text-slate-800">{label}</h2>
            <div className="divide-y divide-slate-100">
              <Choice label="Sub-categories (e.g. Men's Wear)" value={value.layout} onChange={(v) => set(key, fallback, 'layout', v)} testId={`layout-${key}`} />
              {collections
                ? <Choice label="Collections inside them (e.g. Jeans)" value={value.childLayout} onChange={(v) => set(key, fallback, 'childLayout', v)} testId={`layout-${key}-collections`} />
                : <p className="py-3 text-[11px] font-semibold text-slate-400">Tapping a sub-category opens its sidebar page, so there is no collections row here.</p>}
            </div>
          </section>
        );
      })}

      <button type="button" onClick={save} disabled={saving || !dirty} data-testid="layout-save" className="h-11 px-6 rounded-xl bg-blue-600 text-white text-xs font-black uppercase tracking-wider flex items-center gap-2 disabled:opacity-50">
        {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />} Save
      </button>
    </div>
  );
};

export default CategoryLayout;
