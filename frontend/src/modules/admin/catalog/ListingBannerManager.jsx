import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { categoriesApi, bannersApi } from '../services/api';
import { extractList } from '../utils/mappers';
import { BannerBox, ManageBannersDialog } from './BannerKit';
import { useCreateTarget } from './useBannerActions';
import { Loader2, ChevronDown, Check, Search, ImagePlus } from 'lucide-react';
import toast from 'react-hot-toast';
import SearchActions from '../../../shared/components/SearchActions';

const idOf = (o) => String(o?._id || o?.id || '');
const inputCls = 'w-full border rounded-xl px-4 py-2.5 text-sm font-bold outline-none';
const labelCls = 'text-[10px] font-black uppercase tracking-widest text-slate-400';
// Dropdown in the admin theme (slate/black, rounded) that stays inside its box and scrolls, with search.
const ThemedSelect = ({ value, options, onChange, placeholder = 'Select', testId }) => {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const box = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);
  const current = options.find((o) => o.value === value);
  const shown = q.trim() ? options.filter((o) => o.label.toLowerCase().includes(q.trim().toLowerCase())) : options;
  return (
    <div ref={box} className="relative w-full" data-testid={testId}>
      <button
        type="button"
        onClick={() => { setOpen((v) => !v); setQ(''); }}
        className={`${inputCls} bg-white flex items-center justify-between gap-2 text-left border-slate-200 hover:border-slate-400 ${open ? 'border-slate-900' : ''}`}
      >
        <span className={`truncate ${current ? 'text-slate-900' : 'text-slate-400'}`}>{current ? current.label : placeholder}</span>
        <ChevronDown size={16} className={`flex-shrink-0 text-slate-500 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="absolute z-30 left-0 right-0 mt-1.5 bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden">
          <div className="relative p-2 border-b border-slate-100">
            <Search size={14} className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search…" data-testid={testId ? `${testId}-search` : undefined} className="w-full pl-8 pr-16 py-2 text-sm font-bold rounded-lg bg-slate-50 outline-none" />
            <SearchActions value={q} onChange={setQ} className="absolute right-1 top-1/2 -translate-y-1/2" />
          </div>
          <ul role="listbox" className="max-h-64 overflow-y-auto py-1">
            {shown.map((o) => (
              <li key={o.value || '__none'} role="option" aria-selected={o.value === value}>
                <button
                  type="button"
                  onClick={() => { onChange(o.value); setOpen(false); }}
                  className={`w-full flex items-center justify-between gap-2 px-4 py-2.5 text-sm font-bold text-left ${o.value === value ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-slate-100'}`}
                >
                  <span className="truncate">{o.label}</span>
                  {o.value === value && <Check size={14} className="flex-shrink-0" />}
                </button>
              </li>
            ))}
            {shown.length === 0 && <li className="px-4 py-3 text-sm font-bold text-slate-400">No match</li>}
          </ul>
        </div>
      )}
    </div>
  );
};

const fetchBanners = async (id) => {
  const { data, error } = await bannersApi.getAll({ categoryId: id, placement: 'listing' });
  return { banners: error ? [] : extractList(data), error };
};

const ListingBannerManager = () => {
  // Which tab's categories to pick from, e.g. Mithilakart (Fashion > Men's Wear > Jeans).
  const [flow, setFlow] = useState('mithilakart');
  const [tree, setTree] = useState([]);
  // Chosen ids from main category downwards: [main, sub, child, ...]. The banner target is the deepest one below main.
  const [path, setPath] = useState([]);
  const [banners, setBanners] = useState([]);
  const [loading, setLoading] = useState(false);
  const [manageOpen, setManageOpen] = useState(false);
  const [focusId, setFocusId] = useState(null);
  const [creating, setCreating] = useState(false); // opened with "Create Banner" rather than the box's "Manage Banners"
  const target = useCreateTarget(fetchBanners);
  const scrollToBox = useRef(false); // bring the box into view once new banners are saved

  // Select levels: main categories that have sub-categories, then the children of whatever is chosen.
  const levels = useMemo(() => {
    const out = [];
    let nodes = tree.filter((n) => (n.children || []).length);
    for (let i = 0; nodes.length; i += 1) {
      const selected = path[i] || '';
      out.push({ nodes, selected });
      const node = nodes.find((n) => idOf(n) === selected);
      nodes = node ? (node.children || []) : [];
    }
    return out;
  }, [tree, path]);
  const categoryId = path.length >= 2 ? path[path.length - 1] : '';
  const pathNames = useMemo(() => {
    const names = [];
    let nodes = tree;
    path.forEach((id) => { const n = nodes.find((x) => idOf(x) === id); if (n) { names.push(n.name); nodes = n.children || []; } });
    return names;
  }, [tree, path]);
  // Every sub-category and child category of the tab as one list ("Fashion › Men's Wear › Jeans"), for the Create Banner dropdown.
  const flat = useMemo(() => {
    const out = [];
    const walk = (nodes, ids, names) => nodes.forEach((n) => {
      const nextIds = [...ids, idOf(n)]; const nextNames = [...names, n.name];
      if (nextIds.length >= 2) out.push({ id: idOf(n), ids: nextIds, label: nextNames.join(' › ') });
      walk(n.children || [], nextIds, nextNames);
    });
    walk(tree, [], []);
    return out;
  }, [tree]);
  const pickFlat = (id) => { const f = flat.find((x) => x.id === id); if (f) setPath(f.ids); };
  const openCreate = () => { target.reset(); setFocusId(null); setCreating(true); setManageOpen(true); };
  const openManage = (banner = null) => { setFocusId(banner ? idOf(banner) : null); setCreating(false); setManageOpen(true); };
  const pickLevel = (i, id) => setPath((p) => (id ? [...p.slice(0, i), id] : p.slice(0, i)));

  // The chosen tab's own categories (the public tree already applies per-tab visibility).
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data, error } = await categoriesApi.publicTree(flow);
      if (cancelled) return;
      if (error) return toast.error(error);
      setTree(extractList(data));
    })();
    return () => { cancelled = true; };
  }, [flow]);

  const switchFlow = (id) => {
    if (id === flow) return;
    setFlow(id);
    setTree([]);
    setPath([]);
    setBanners([]);
  };

  const load = useCallback(async (id, silent = false) => {
    if (!id) { setBanners([]); return; }
    if (!silent) setLoading(true);
    const { data, error } = await bannersApi.getAll({ categoryId: id, placement: 'listing' });
    if (error) { toast.error(error); setBanners([]); } else { setBanners(extractList(data)); }
    setLoading(false);
  }, []);

  useEffect(() => { load(categoryId); }, [categoryId, load]);

  // New banners can be for another category than the one on screen: show that one.
  const afterSave = () => {
    if (!creating || target.createFor === categoryId) load(categoryId, true);
    else pickFlat(target.createFor);
    if (creating) scrollToBox.current = true;
  };
  useEffect(() => {
    if (manageOpen || loading || !scrollToBox.current) return;
    const box = document.querySelector('[data-testid="listing-group"]');
    if (!box) return;
    scrollToBox.current = false;
    box.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [banners, loading, manageOpen]);

  return (
    <div className="space-y-6" data-testid="listing-banners-panel">
      <div className="flex flex-wrap justify-between gap-4 items-center">
        <p className="text-xs text-slate-500 font-bold max-w-2xl">
          Banner shown below the sub-category strip on a Mithilakart page (for example Fashion, Men's Wear, Jeans) and at the top of a Mithilak, Quick Shop or Fresh &amp; Groceries sub-category page (the page with the left sidebar). “Create Banner” adds new banners on any sub-category; “Manage Banners” on the box changes the ones already there. Live after save.
        </p>
        <button onClick={openCreate} disabled={!flat.length} data-testid="listing-create-banner" className="flex items-center gap-2 px-6 py-2.5 bg-green-700 text-white rounded-full text-sm font-black hover:bg-green-800 disabled:opacity-40">
          <ImagePlus size={16} /> Create Banner
        </button>
      </div>

      <div className="flex flex-wrap gap-2" data-testid="listing-flow-switch">
        {[['mithilakart', 'Mithilakart'], ['mithilak', 'Mithilak'], ['quick_shop', 'Quick Shop'], ['groceries_fresh', 'Fresh & Groceries']].map(([id, label]) => (
          <button
            key={id}
            type="button"
            data-testid={`listing-flow-${id}`}
            onClick={() => switchFlow(id)}
            className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest border-2 transition-all ${
              flow === id ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-500 border-slate-200'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-3xl" data-testid="listing-category-pickers">
        {levels.map((lv, i) => {
          return (
            <div key={i} className="space-y-1">
              <span className={labelCls}>{i === 0 ? 'Main category' : i === 1 ? "Sub-category (e.g. Men's Wear)" : 'Child category (optional)'}</span>
              <ThemedSelect
                testId={`listing-level-${i}`}
                value={lv.selected}
                placeholder={i === 0 ? 'Select main category' : i === 1 ? 'Select sub-category' : 'Whole page (All)'}
                options={[
                  ...(i >= 2 ? [{ value: '', label: `All of ${pathNames[i - 1] || 'parent'}` }] : []),
                  ...lv.nodes.map((n) => ({ value: idOf(n), label: n.name })),
                ]}
                onChange={(id) => pickLevel(i, id)}
              />
            </div>
          );
        })}
      </div>
      {pathNames.length > 0 && <p className="text-[11px] text-slate-400 font-bold">{pathNames.join(' › ')}</p>}
      <p className="text-xs text-slate-500 font-bold max-w-xl">
        Banners show only on the exact category you pick: the sub-category's own view (for example Men's Wear), or one child category (for example Jeans). A child with no banner of its own shows no banner.
      </p>
      {!categoryId && <p className="text-sm font-bold text-slate-400">Choose a sub-category to see its banners.</p>}

      {loading && <div className="flex justify-center py-12 text-slate-400 gap-2"><Loader2 className="animate-spin" /> Loading...</div>}

      {!loading && categoryId && (
        <BannerBox
          testId="listing-group"
          manageButton
          confirmHide
          title={`${pathNames[pathNames.length - 1] || 'Sub-category'} — banners`}
          hint="Shown only on this exact category."
          banners={banners}
          defaultRatio="16:9"
          onChanged={() => load(categoryId, true)}
          onManage={(b) => openManage(b)}
        />
      )}
      {tree.length > 0 && levels.length === 0 && <div className="text-sm text-slate-400 font-bold">No sub-categories found for this tab.</div>}

      <ManageBannersDialog
        testId="listing-manage"
        isOpen={manageOpen}
        onClose={() => setManageOpen(false)}
        title={creating ? 'Create banner — sub-category page' : `Manage banners — ${pathNames[pathNames.length - 1] || 'Sub-category'}`}
        createOnly={creating}
        notReady={creating && !target.ready}
        confirmHide
        focusId={focusId}
        fields={['dates']}
        targetLabel="Which category?"
        targetOptions={flat.map((f) => ({ value: f.id, label: f.label }))}
        targetValue={creating ? target.createFor : categoryId}
        onTargetChange={target.setCreateFor}
        loading={!creating && loading}
        banners={creating ? target.banners : banners}
        defaultRatio="16:9"
        makePayload={(row, order) => ({ title: row.title, imageUrl: row.imageUrl, linkUrl: row.linkUrl || null, categoryId: creating ? target.createFor : categoryId, placement: 'listing', sortOrder: order, isActive: true })}
        onChanged={afterSave}
        linkPlaceholder="Link when tapped (optional) e.g. /mithilak/c/…"
      />
    </div>
  );
};

export default ListingBannerManager;
