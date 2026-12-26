import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, Save, RotateCcw } from 'lucide-react';
import toast from 'react-hot-toast';
import { settingsApi } from '../services/api';
import { clearPublicCache } from '../../../shared/api/publicCache';
import { BOX_DEFAULTS, BOX_LIMITS, TAB_SECTION, categoryBoxStyle, normalizeBox } from '../../../shared/theme/categoryBox';

const SIZE_FIELDS = [
  ['radius', 'Corner roundness'],
  ['padding', 'Space inside (padding)'],
  ['margin', 'Space outside (margin)'],
];

/** Look of the "Shop by Category" box and its tiles, for the tab picked above. */
const CategoryBoxDesign = ({ tab }) => {
  const section = TAB_SECTION[tab];
  const [saved, setSaved] = useState(null); // every section, as last saved
  const [drafts, setDrafts] = useState({}); // unsaved edits per section, kept while switching tabs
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

  if (error) return <p className="text-xs font-bold text-rose-600">Box design could not be loaded: {error}</p>;
  if (!saved) return null;

  const current = normalizeBox(saved[section]);
  const form = drafts[section] || current;
  const dirty = JSON.stringify(form) !== JSON.stringify(current);
  const set = (patch) => setDrafts((d) => ({ ...d, [section]: { ...form, ...patch } }));

  const save = async () => {
    setSaving(true);
    const next = { ...saved, [section]: form };
    const { error: err } = await settingsApi.update({ categoryBox: next });
    setSaving(false);
    if (err) { toast.error(err); return; }
    clearPublicCache();
    setSaved(next);
    setDrafts((d) => { const rest = { ...d }; delete rest[section]; return rest; });
    toast.success('Category box saved');
  };

  const style = categoryBoxStyle(section, form);
  const previewGrid = form.layout ? form.layout === 'grid' : section !== 'mithilakart';

  return (
    <section className="bg-white border border-slate-100 rounded-2xl p-4 space-y-4" data-testid="category-box-design">
      <div>
        <h2 className="font-black text-sm uppercase tracking-widest text-slate-700">Category box design</h2>
        <p className="text-[11px] text-slate-400 font-bold">The box around the &quot;Shop by Category&quot; tiles. Applies to every category page of the tab selected above. Side scroll or same page is set in <Link to="/admin/storefront/category-layout" className="text-blue-600 underline">Sub-category Layout</Link>.</p>
      </div>

      <div className="grid md:grid-cols-2 gap-5">
        <div className="space-y-4">
          <label className="flex items-center gap-2 text-sm font-bold text-slate-700">
            <input type="checkbox" checked={form.enabled} onChange={(e) => set({ enabled: e.target.checked })} data-testid="category-box-enabled" />
            Show the box
          </label>

          <fieldset disabled={!form.enabled} className="space-y-4 disabled:opacity-40">
            <div className="flex items-center gap-3 flex-wrap">
              <span className="text-xs font-bold text-slate-600">Background colour</span>
              <input type="color" value={form.bgColor || '#f5f5f5'} onChange={(e) => set({ bgColor: e.target.value })} data-testid="category-box-bg" aria-label="Background colour" className="h-9 w-12 rounded-lg border border-slate-200 bg-white p-1 cursor-pointer" />
              {form.bgColor
                ? <button type="button" onClick={() => set({ bgColor: '' })} data-testid="category-box-bg-theme" className="text-[11px] font-black text-blue-600">Use theme colour</button>
                : <span className="text-[11px] font-bold text-slate-400">Using the tab&apos;s theme colour</span>}
            </div>
            {SIZE_FIELDS.map(([key, label]) => (
              <label key={key} className="block">
                <span className="flex justify-between text-xs font-bold text-slate-600"><span>{label}</span><span className="text-slate-400">{form[key]} px</span></span>
                <input type="range" min={BOX_LIMITS[key][0]} max={BOX_LIMITS[key][1]} value={form[key]} onChange={(e) => set({ [key]: Number(e.target.value) })} data-testid={`category-box-${key}`} className="w-full accent-slate-900" />
              </label>
            ))}
          </fieldset>
        </div>

        <div className="rounded-2xl bg-slate-100 p-3" aria-hidden="true">
          <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Preview</p>
          <div className="bg-white rounded-xl p-2">
            <div style={style} data-testid="category-box-preview">
              <p className="text-[15px] font-bold text-[#3F2A20] mb-2">Shop by Category</p>
              <div className={previewGrid ? 'grid grid-cols-4 gap-2' : 'flex gap-2 overflow-hidden'} data-testid="category-box-preview-tiles">
                {[0, 1, 2, 3, 4, 5, 6, 7].map((n) => <div key={n} className={`aspect-square rounded-xl bg-white border border-slate-200 ${previewGrid ? '' : 'w-[19%] shrink-0'}`} />)}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="flex gap-2 justify-end">
        <button type="button" onClick={() => set({ ...BOX_DEFAULTS, layout: form.layout, childLayout: form.childLayout })} data-testid="category-box-reset" className="px-4 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest text-slate-500 border border-slate-200 flex items-center gap-1.5">
          <RotateCcw size={13} /> Default
        </button>
        <button type="button" onClick={save} disabled={!dirty || saving} data-testid="category-box-save" className="px-5 py-2.5 bg-slate-900 text-white rounded-xl text-[10px] font-black uppercase tracking-widest disabled:opacity-40 flex items-center gap-1.5">
          {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} Save design
        </button>
      </div>
    </section>
  );
};

export default CategoryBoxDesign;
