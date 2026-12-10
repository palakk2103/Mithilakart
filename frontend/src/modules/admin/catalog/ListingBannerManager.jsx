import { useState, useEffect, useCallback, useMemo } from 'react';
import { categoriesApi, bannersApi } from '../services/api';
import { extractList } from '../utils/mappers';
import Modal from '../components/ui/Modal';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import { uploadCmsImage } from '../../../shared/services/uploadService';
import { Plus, Trash2, Edit2, Eye, EyeOff, Save, Loader2, Upload } from 'lucide-react';
import toast from 'react-hot-toast';

const idOf = (o) => String(o?._id || o?.id || '');
const toLocalInput = (d) => (d ? new Date(d).toISOString().slice(0, 16) : '');
const fromLocalInput = (v) => (v ? new Date(v).toISOString() : null);
const inputCls = 'w-full border rounded-xl px-4 py-2.5 text-sm font-bold outline-none';
const labelCls = 'text-[10px] font-black uppercase tracking-widest text-slate-400';
const EMPTY = { title: '', linkUrl: '', imageUrl: '', sortOrder: 0, isActive: true, startDate: '', endDate: '' };

// Flatten the category tree below the main categories: "Main > Sub > Child" with a depth for indentation.
const flatten = (nodes, trail = [], depth = 0, out = []) => {
  (nodes || []).forEach((n) => {
    const path = [...trail, n.name];
    if (depth >= 1) out.push({ id: idOf(n), name: n.name, label: path.join(' › '), depth });
    flatten(n.children, path, depth + 1, out);
  });
  return out;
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
  const [tab, setTab] = useState('mithilak');
  const [tree, setTree] = useState([]);
  const [categoryId, setCategoryId] = useState('');
  const [banners, setBanners] = useState([]);
  const [loading, setLoading] = useState(false);
  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const options = useMemo(() => flatten(tree), [tree]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data, error } = await categoriesApi.publicTree(tab);
      if (cancelled) return;
      if (error) return toast.error(error);
      const list = extractList(data);
      setTree(list);
      const first = flatten(list)[0];
      setCategoryId(first ? first.id : '');
      if (!first) setBanners([]);
    })();
    return () => { cancelled = true; };
  }, [tab]);

  const load = useCallback(async (id) => {
    if (!id) return;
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
    toast.success(editing ? 'Banner updated' : 'Banner added');
    setModal(false);
    load(categoryId);
  };

  const toggle = async (banner) => {
    const { error } = await bannersApi.update(idOf(banner), { isActive: banner.isActive === false });
    if (error) toast.error(error); else load(categoryId);
  };

  const remove = async () => {
    const { error } = await bannersApi.delete(idOf(deleteTarget));
    if (error) return toast.error(error);
    toast.success('Banner deleted');
    setDeleteTarget(null);
    load(categoryId);
  };

  const selected = options.find((o) => o.id === categoryId);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black text-slate-900 uppercase tracking-tight">Listing Page Banners</h1>
        <p className="text-[11px] text-slate-400 font-bold uppercase tracking-widest mt-1">
          Banner shown at the top of a sub-category page (the page with the left sidebar). Live after save.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {[['mithilak', 'Mithilak'], ['mithilakart', 'MithilaKart']].map(([id, label]) => (
          <button key={id} onClick={() => setTab(id)} data-testid={`listing-tab-${id}`}
            className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest border-2 transition-all ${tab === id ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-500 border-slate-200'}`}>
            {label}
          </button>
        ))}
      </div>
      {tab === 'mithilakart' && (
        <p className="text-xs font-bold text-amber-600">Customers currently see these banners only on the Mithilak tab.</p>
      )}

      <label className="block space-y-1 max-w-xl">
        <span className={labelCls}>Category (sub-category page)</span>
        <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} data-testid="listing-category-select" className={inputCls}>
          {options.map((o) => (
            <option key={o.id} value={o.id}>{`${'— '.repeat(o.depth - 1)}${o.name}${o.depth === 1 ? '  (All items page)' : ''}`}</option>
          ))}
        </select>
        {selected && <span className="block text-[11px] text-slate-400 font-bold">{selected.label}</span>}
      </label>
      <p className="text-xs text-slate-500 font-bold max-w-xl">
        A banner on a category shows on its "All" view and on that category&apos;s own page. A child category with no banner of its own shows its parent&apos;s banners.
      </p>

      {loading && <div className="flex justify-center py-12 text-slate-400 gap-2"><Loader2 className="animate-spin" /> Loading...</div>}

      {!loading && categoryId && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-black text-sm uppercase tracking-widest text-slate-700">Banners ({banners.length})</h2>
            <button onClick={() => open()} data-testid="listing-add-banner" className="flex items-center gap-2 px-4 py-2 bg-blue-500 text-white rounded-xl text-[10px] font-black uppercase tracking-widest"><Plus size={14} /> Add Banner</button>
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
      {!options.length && <div className="text-sm text-slate-400 font-bold">No sub-categories found for this tab.</div>}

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
          <button onClick={save} disabled={saving} data-testid="listing-save-banner" className="w-full py-3 bg-blue-600 text-white rounded-xl text-xs font-black uppercase flex items-center justify-center gap-2">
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
