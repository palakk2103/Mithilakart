import { useEffect, useState } from 'react';
import { Loader2, Save, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { settingsApi, categoriesApi } from '../services/api';
import { extractList } from '../utils/mappers';
import { clearPublicCache } from '../../../shared/api/publicCache';
import { normalizeBox, normalizeOverrides } from '../../../shared/theme/categoryBox';
import SearchableSelect from '../components/ui/SearchableSelect';

// `collections`: only MithilaKart shows a second row under a sub-category; the other tabs open a sidebar page.
const SECTIONS = [
  { key: 'mithilakart', tab: 'mithilakart', label: 'Mithilakart', fallback: 'scroll', collections: true },
  { key: 'mithilak', tab: 'mithilak', label: 'Mithilak', fallback: 'grid' },
  { key: 'quickshop', tab: 'quick_shop', label: 'Quick Shop', fallback: 'grid' },
  { key: 'freshgrocery', tab: 'groceries_fresh', label: 'Fresh & Groceries', fallback: 'grid' },
];

const CHOICES = [
  ['scroll', 'Slide', 'One row, swipe sideways'],
  ['grid', 'Same page', '4 in a row, rest below'],
];
const TITLE = Object.fromEntries(CHOICES.map(([id, title]) => [id, title]));

const idOf = (c) => String(c?._id || c?.id || '');
const childrenOf = (c) => (Array.isArray(c?.children) ? c.children : []);
// Same choices whatever order they were saved or picked in.
const fingerprint = (map) => JSON.stringify(Object.entries(normalizeOverrides(map))
  .map(([id, o]) => [id, o.layout || '', o.childLayout || ''])
  .sort((a, b) => a[0].localeCompare(b[0])));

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

/** One category's choice: follow the section's default, or its own. */
const Pick = ({ label, value, fallbackValue, onChange, testId }) => (
  <div className="flex items-center justify-between gap-2 flex-wrap" data-testid={testId}>
    <span className="text-xs font-bold text-slate-600">{label}</span>
    <div className="flex rounded-xl border border-slate-200 bg-white p-0.5">
      {[['', `Default (${TITLE[fallbackValue]})`], ...CHOICES].map(([id, title]) => (
        <button
          key={id || 'default'}
          type="button"
          aria-pressed={value === id}
          onClick={() => onChange(id)}
          data-testid={`${testId}-${id || 'default'}`}
          className={`px-2.5 py-1.5 rounded-lg text-[11px] font-black whitespace-nowrap ${value === id ? 'bg-slate-900 text-white' : 'text-slate-500'}`}
        >
          {title}
        </button>
      ))}
    </div>
  </div>
);

/** Main categories of one section that are shown differently from the section's default. */
const CategoryOverrides = ({ section, categories, overrides, defaults, onChange }) => {
  const [opened, setOpened] = useState([]); // picked from the list, still on "Default" for both
  const ids = [...new Set([...Object.keys(overrides), ...opened])];
  const byId = new Map((categories || []).map((c) => [idOf(c), c]));
  // Only categories that have sub-categories have anything to lay out.
  const addable = (categories || []).filter((c) => childrenOf(c).length > 0 && !ids.includes(idOf(c)));

  const set = (id, field, value) => {
    const next = { ...overrides, [id]: { ...overrides[id], [field]: value } };
    if (!next[id].layout && !next[id].childLayout) {
      delete next[id];
      setOpened((o) => (o.includes(id) ? o : [...o, id]));
    }
    onChange(next);
  };
  const remove = (id) => {
    const next = { ...overrides };
    delete next[id];
    setOpened((o) => o.filter((x) => x !== id));
    onChange(next);
  };

  return (
    <div className="pt-3 pb-1 space-y-2" data-testid={`overrides-${section.key}`}>
      <p className="text-[11px] font-black uppercase tracking-widest text-slate-400">Different for a particular main category</p>
      {ids.map((id) => {
        const category = byId.get(id);
        const hasCollections = section.collections && childrenOf(category).some((sub) => childrenOf(sub).length > 0);
        return (
          <div key={id} className="rounded-xl bg-slate-50 border border-slate-200/70 p-3 space-y-2" data-testid={`override-${section.key}-${id}`}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-black text-slate-800 min-w-0 truncate">
                {category?.name || (categories ? 'Category no longer available' : 'Loading…')}
              </span>
              <button type="button" onClick={() => remove(id)} aria-label={`Remove ${category?.name || 'category'}`} data-testid={`override-${section.key}-${id}-remove`} className="w-8 h-8 shrink-0 rounded-lg flex items-center justify-center text-slate-400 hover:text-rose-600">
                <X size={16} />
              </button>
            </div>
            <Pick label="Sub-categories" value={overrides[id]?.layout || ''} fallbackValue={defaults.layout} onChange={(v) => set(id, 'layout', v)} testId={`override-${section.key}-${id}-layout`} />
            {section.collections && (hasCollections
              ? <Pick label="Collections" value={overrides[id]?.childLayout || ''} fallbackValue={defaults.childLayout} onChange={(v) => set(id, 'childLayout', v)} testId={`override-${section.key}-${id}-collections`} />
              : category && <p className="text-[11px] font-semibold text-slate-400">No collections inside its sub-categories.</p>)}
          </div>
        );
      })}
      <SearchableSelect
        options={addable.map((c) => ({ value: idOf(c), label: c.name }))}
        onChange={(id) => setOpened((o) => [...o, id])}
        disabled={!addable.length}
        emptyLabel={categories ? '+ Choose a main category…' : 'Loading categories…'}
        hideEmptyOption
        searchPlaceholder="Search main category…"
        ariaLabel={`${section.label} main category`}
        testId={`override-${section.key}-add`}
        buttonClassName="border-2 border-dashed border-slate-300 text-slate-600"
      />
    </div>
  );
};

/** Whether each storefront section shows its sub-category tiles as a swipeable row or all on the page. */
const CategoryLayout = () => {
  const [saved, setSaved] = useState(null); // the whole categoryBox setting, as last saved
  const [changes, setChanges] = useState({}); // only what the admin touched: { section: { layout, childLayout, categories } }
  const [trees, setTrees] = useState({}); // main categories of each section, by section key
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    settingsApi.getAll().then(({ data, error: err }) => {
      if (cancelled) return;
      if (err) setError(err);
      else setSaved(data?.settings?.categoryBox || {});
    });
    SECTIONS.forEach(({ key, tab, label }) => {
      categoriesApi.publicTree(tab).then(({ data, error: err }) => {
        if (cancelled) return;
        if (err) toast.error(`${label} categories could not be loaded: ${err}`);
        else setTrees((t) => ({ ...t, [key]: extractList(data) }));
      });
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
    return before.layout !== after.layout || before.childLayout !== after.childLayout
      || fingerprint(saved[key]?.categories) !== fingerprint(merged(key).categories);
  });
  // Changing the sub-categories must not move the collections along with them, so both are written.
  const set = (key, fallback, field, value) => setChanges((c) => ({ ...c, [key]: { ...c[key], ...shown(merged(key), fallback), [field]: value } }));
  const setCategories = (key, categories) => setChanges((c) => ({ ...c, [key]: { ...c[key], categories } }));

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
        <p className="text-xs text-slate-500 font-semibold mt-1">How customers see the sub-categories after tapping a main category. Set a default for each section, then change any main category that should look different.</p>
      </div>

      {SECTIONS.map((section) => {
        const { key, label, fallback, collections } = section;
        const value = shown(merged(key), fallback);
        return (
          <section key={key} className="bg-white border border-slate-200/70 rounded-2xl px-4 py-3">
            <h2 className="text-sm font-black uppercase tracking-widest text-slate-800">{label}</h2>
            <div className="divide-y divide-slate-100">
              <Choice label="Sub-categories (e.g. Men's Wear)" value={value.layout} onChange={(v) => set(key, fallback, 'layout', v)} testId={`layout-${key}`} />
              {collections
                ? <Choice label="Collections inside them (e.g. Jeans)" value={value.childLayout} onChange={(v) => set(key, fallback, 'childLayout', v)} testId={`layout-${key}-collections`} />
                : <p className="py-3 text-[11px] font-semibold text-slate-400">Tapping a sub-category opens its sidebar page, so there is no collections row here.</p>}
              <CategoryOverrides
                section={section}
                categories={trees[key]}
                overrides={normalizeOverrides(merged(key).categories)}
                defaults={value}
                onChange={(categories) => setCategories(key, categories)}
              />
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
