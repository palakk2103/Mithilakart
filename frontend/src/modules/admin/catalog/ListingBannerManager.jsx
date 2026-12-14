import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { categoriesApi, bannersApi } from '../services/api';
import { extractList } from '../utils/mappers';
import Modal from '../components/ui/Modal';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import { uploadCmsImage } from '../../../shared/services/uploadService';
import { clearPublicCache } from '../../../shared/api/publicCache';
import { Plus, Trash2, Edit2, Eye, EyeOff, Save, Loader2, Upload, ChevronDown, Check, Search } from 'lucide-react';
import toast from 'react-hot-toast';

const idOf = (o) => String(o?._id || o?.id || '');
const toLocalInput = (d) => (d ? new Date(d).toISOString().slice(0, 16) : '');
const fromLocalInput = (v) => (v ? new Date(v).toISOString() : null);
const inputCls = 'w-full border rounded-xl px-4 py-2.5 text-sm font-bold outline-none';
const labelCls = 'text-[10px] font-black uppercase tracking-widest text-slate-400';
const EMPTY = { title: '', linkUrl: '', imageUrl: '', sortOrder: 0, isActive: true, startDate: '', endDate: '' };

// Dropdown in the admin theme (slate/black, rounded) that stays inside its box and scrolls; searchable when long.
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
  const searchable = options.length > 8;
  const shown = searchable && q.trim() ? options.filter((o) => o.label.toLowerCase().includes(q.trim().toLowerCase())) : options;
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
          {searchable && (
            <div className="relative p-2 border-b border-slate-100">
              <Search size={14} className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search…" className="w-full pl-8 pr-3 py-2 text-sm font-bold rounded-lg bg-slate-50 outline-none" />
            </div>
          )}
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

const ImageField = ({ value, onChange }) => {
  const [uploading, setUploading] = useState(false);
  const upload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try { onChange(await uploadCmsImage(file)); } catch (err) { toast.error(err.message || 'Upload failed'); } finally { setUploading(false); }
  };
  return (
    <div className="space-y-1">
      <span className={labelCls}>Banner image (16:9, 1200 × 675 px)</span>
      <div className="flex gap-2">
        <input value={value || ''} onChange={(e) => onChange(e.target.value)} placeholder="Image URL" className={`${inputCls} flex-1`} />
        <label className="flex items-center px-4 bg-slate-100 rounded-xl cursor-pointer" aria-label="Upload image">
          {uploading ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />}
          <input type="file" accept="image/*" className="hidden" onChange={upload} />
        </label>
      </div>
      {value && <div className="aspect-[16/9] w-full max-w-[320px] rounded-xl overflow-hidden bg-slate-100"><img src={value} alt="" className="w-full h-full object-cover" /></div>}
    </div>
  );
};

const ListingBannerManager = () => {
  // Which tab's categories to pick from: Mithilakart (Fashion > Men's Wear > Jeans) or Mithilak.
  const [flow, setFlow] = useState('mithilakart');
  const [tree, setTree] = useState([]);
  // Chosen ids from main category downwards: [main, sub, child, ...]. The banner target is the deepest one below main.
  const [path, setPath] = useState([]);
  const [banners, setBanners] = useState([]);
  const [loading, setLoading] = useState(false);
  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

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

  const load = useCallback(async (id) => {
    if (!id) { setBanners([]); return; }
    setLoading(true);
    const { data, error } = await bannersApi.getAll({ categoryId: id, placement: 'listing' });
    if (error) { toast.error(error); setBanners([]); } else { setBanners(extractList(data)); }
    setLoading(false);
  }, []);

  useEffect(() => { load(categoryId); }, [categoryId, load]);

  const open = (banner = null) => {
    setEditing(banner);
    setForm(banner ? {
      title: banner.title || '', linkUrl: banner.linkUrl || '', imageUrl: banner.imageUrl || '',
      sortOrder: banner.sortOrder ?? 0, isActive: banner.isActive !== false,
      startDate: banner.startDate || '', endDate: banner.endDate || '',
    } : { ...EMPTY, sortOrder: banners.length });
    setModal(true);
  };

  const save = async () => {
    if (!form.title.trim() || !form.imageUrl.trim()) return toast.error('Title and image are required');
    setSaving(true);
    const payload = {
      title: form.title.trim(),
      imageUrl: form.imageUrl.trim(),
      linkUrl: form.linkUrl || null,
      categoryId,
      placement: 'listing',
      sortOrder: Number(form.sortOrder) || 0,
      isActive: form.isActive,
      startDate: form.startDate || null,
      endDate: form.endDate || null,
    };
    const result = editing ? await bannersApi.update(idOf(editing), payload) : await bannersApi.create(payload);
    setSaving(false);
    if (result.error) return toast.error(result.error);
    clearPublicCache();
    toast.success(editing ? 'Banner updated' : 'Banner added');
    setModal(false);
    load(categoryId);
  };

  const toggle = async (banner) => {
    const { error } = await bannersApi.update(idOf(banner), { isActive: banner.isActive === false });
    if (error) toast.error(error); else { clearPublicCache(); load(categoryId); }
  };

  const remove = async () => {
    const { error } = await bannersApi.delete(idOf(deleteTarget));
    if (error) return toast.error(error);
    clearPublicCache();
    toast.success('Banner deleted');
    setDeleteTarget(null);
    load(categoryId);
  };

  return (
    <div className="space-y-6" data-testid="listing-banners-panel">
      <p className="text-xs text-slate-500 font-bold max-w-2xl">
        Banner shown below the sub-category strip on a Mithilakart page (for example Fashion, Men's Wear, Jeans) and at the top of a Mithilak sub-category page (the page with the left sidebar). Live after save.
      </p>

      <div className="flex flex-wrap gap-2" data-testid="listing-flow-switch">
        {[['mithilakart', 'Mithilakart'], ['mithilak', 'Mithilak']].map(([id, label]) => (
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
      {!categoryId && <p className="text-sm font-bold text-slate-400">Choose a sub-category to manage its banners.</p>}

      {loading && <div className="flex justify-center py-12 text-slate-400 gap-2"><Loader2 className="animate-spin" /> Loading...</div>}

      {!loading && categoryId && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-black text-sm uppercase tracking-widest text-slate-700">Banners ({banners.length})</h2>
            <button onClick={() => open()} data-testid="listing-add-banner" className="flex items-center gap-2 px-4 py-2 bg-slate-900 text-white rounded-xl text-[10px] font-black uppercase tracking-widest"><Plus size={14} /> Add Banner</button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {banners.map((b) => (
              <div key={idOf(b)} data-testid="listing-banner-row" className="bg-white border border-slate-100 rounded-2xl overflow-hidden shadow-sm">
                <div className="relative aspect-[16/9] bg-slate-100">
                  <img src={b.imageUrl} alt={b.title} className="w-full h-full object-cover" />
                  <button onClick={() => toggle(b)} aria-label="Toggle banner" className={`absolute top-2 right-2 p-1.5 rounded-lg ${b.isActive !== false ? 'bg-green-500 text-white' : 'bg-slate-400 text-white'}`}>
                    {b.isActive !== false ? <Eye size={14} /> : <EyeOff size={14} />}
                  </button>
                </div>
                <div className="p-3 space-y-2">
                  <h3 className="font-black text-sm text-slate-900">{b.title}</h3>
                  <div className="flex gap-2">
                    <button onClick={() => open(b)} className="flex-1 py-2 bg-slate-50 rounded-lg text-[10px] font-black uppercase flex items-center justify-center gap-1"><Edit2 size={12} /> Edit</button>
                    <button onClick={() => setDeleteTarget(b)} aria-label="Delete banner" className="p-2 bg-red-50 text-red-500 rounded-lg"><Trash2 size={14} /></button>
                  </div>
                </div>
              </div>
            ))}
            {banners.length === 0 && <div className="col-span-full py-8 text-center text-slate-400 text-sm font-bold">No banners for this category.</div>}
          </div>
        </section>
      )}
      {tree.length > 0 && levels.length === 0 && <div className="text-sm text-slate-400 font-bold">No sub-categories found for this tab.</div>}

      <Modal isOpen={modal} onClose={() => setModal(false)} title={editing ? 'Edit Banner' : 'Add Banner'} size="lg">
        <div className="space-y-3">
          <input value={form.title} onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))} placeholder="Title (internal name)" className={inputCls} />
          <ImageField value={form.imageUrl} onChange={(v) => setForm((p) => ({ ...p, imageUrl: v }))} />
          <input value={form.linkUrl} onChange={(e) => setForm((p) => ({ ...p, linkUrl: e.target.value }))} placeholder="Link when tapped (optional) e.g. /mithilak/c/…" className={inputCls} />
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className={labelCls}>Starts (optional)</span>
              <input type="datetime-local" value={toLocalInput(form.startDate)} onChange={(e) => setForm((p) => ({ ...p, startDate: fromLocalInput(e.target.value) }))} className={inputCls} />
            </label>
            <label className="space-y-1">
              <span className={labelCls}>Ends (optional)</span>
              <input type="datetime-local" value={toLocalInput(form.endDate)} onChange={(e) => setForm((p) => ({ ...p, endDate: fromLocalInput(e.target.value) }))} className={inputCls} />
            </label>
          </div>
          <input type="number" value={form.sortOrder} onChange={(e) => setForm((p) => ({ ...p, sortOrder: e.target.value }))} placeholder="Sort order" className={inputCls} />
          <label className="flex items-center gap-2 text-sm font-bold"><input type="checkbox" checked={form.isActive} onChange={(e) => setForm((p) => ({ ...p, isActive: e.target.checked }))} /> Active</label>
          <button onClick={save} disabled={saving} data-testid="listing-save-banner" className="w-full py-3 bg-slate-900 text-white rounded-xl text-xs font-black uppercase flex items-center justify-center gap-2">
            {saving ? <Loader2 className="animate-spin" size={16} /> : <Save size={16} />} Save Banner
          </button>
        </div>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={remove}
        type="delete"
        message="Delete this banner?"
      />
    </div>
  );
};

export default ListingBannerManager;
