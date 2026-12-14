import { useState, useEffect, useCallback } from 'react';
import { categoriesApi, bannersApi, categoryLandingApi } from '../services/api';
import { extractList } from '../utils/mappers';
import Modal from '../components/ui/Modal';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import { uploadCmsImage } from '../../../shared/services/uploadService';
import { clearPublicCache } from '../../../shared/api/publicCache';
import { Plus, Trash2, Edit2, Eye, EyeOff, Save, Loader2, Upload } from 'lucide-react';
import toast from 'react-hot-toast';

// Banners shown at the top of a main-category page (Mithilakart / Mithilak tabs).
// Section order, sub-category heading and promo sections stay in Category Landing.

const idOf = (o) => String(o?._id || o?.id || '');
const toLocalInput = (d) => (d ? new Date(d).toISOString().slice(0, 16) : '');
const fromLocalInput = (v) => (v ? new Date(v).toISOString() : null);
const inputCls = 'w-full border rounded-xl px-4 py-2.5 text-sm font-bold outline-none';
const labelCls = 'text-[10px] font-black uppercase tracking-widest text-slate-400';

const EMPTY_BANNER = {
  title: '', subtitle: '', ctaText: '', linkUrl: '', imageUrl: '', mobileImageUrl: '',
  sortOrder: 0, isActive: true, startDate: '', endDate: '',
};

const ImageField = ({ label, value, onChange }) => {
  const [uploading, setUploading] = useState(false);
  const upload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      onChange(await uploadCmsImage(file));
    } catch (err) {
      toast.error(err.message || 'Upload failed');
    } finally {
      setUploading(false);
    }
  };
  return (
    <div className="space-y-1">
      <span className={labelCls}>{label}</span>
      <div className="flex gap-2">
        <input value={value || ''} onChange={(e) => onChange(e.target.value)} placeholder="Image URL" className={`${inputCls} flex-1`} />
        <label className="flex items-center px-4 bg-slate-100 rounded-xl cursor-pointer" aria-label="Upload image">
          {uploading ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />}
          <input type="file" accept="image/*" className="hidden" onChange={upload} />
        </label>
      </div>
      {value && <img src={value} alt="" className="h-20 w-full object-cover rounded-xl" />}
    </div>
  );
};

const CategoryBannersPanel = () => {
  const [tab, setTab] = useState('mithilakart');
  const [categories, setCategories] = useState([]);
  const [categoryId, setCategoryId] = useState('');
  const [banners, setBanners] = useState([]);
  const [loading, setLoading] = useState(false);

  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_BANNER);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      // The public tree already applies tab visibility + active rules, so the
      // admin sees exactly the main categories customers see in that tab.
      const { data, error } = await categoriesApi.publicTree(tab);
      if (cancelled) return;
      if (error) return toast.error(error);
      const mains = extractList(data);
      setCategories(mains);
      setCategoryId(mains.length ? idOf(mains[0]) : '');
      if (!mains.length) setBanners([]);
    })();
    return () => { cancelled = true; };
  }, [tab]);

  const load = useCallback(async (id) => {
    if (!id) return;
    setLoading(true);
    const { data, error } = await categoryLandingApi.get(id);
    if (error) {
      toast.error(error);
      setBanners([]);
    } else {
      setBanners(data?.banners || []);
    }
    setLoading(false);
  }, []);

  useEffect(() => { load(categoryId); }, [categoryId, load]);

  const open = (banner = null) => {
    setEditing(banner);
    setForm(banner ? {
      title: banner.title || '', subtitle: banner.subtitle || '', ctaText: banner.ctaText || '',
      linkUrl: banner.linkUrl || '', imageUrl: banner.imageUrl || '', mobileImageUrl: banner.mobileImageUrl || '',
      sortOrder: banner.sortOrder ?? 0, isActive: banner.isActive !== false,
      startDate: banner.startDate || '', endDate: banner.endDate || '',
    } : { ...EMPTY_BANNER, sortOrder: banners.length });
    setModal(true);
  };

  const save = async () => {
    if (!form.title.trim() || !form.imageUrl.trim()) return toast.error('Title and image are required');
    setSaving(true);
    const payload = {
      ...form,
      categoryId,
      sortOrder: Number(form.sortOrder) || 0,
      linkUrl: form.linkUrl || null,
      mobileImageUrl: form.mobileImageUrl || null,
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
    if (error) return toast.error(error);
    clearPublicCache();
    load(categoryId);
  };

  const remove = async () => {
    if (!deleteTarget) return;
    const { error } = await bannersApi.delete(idOf(deleteTarget));
    if (error) return toast.error(error);
    clearPublicCache();
    toast.success('Banner deleted');
    setDeleteTarget(null);
    load(categoryId);
  };

  return (
    <div className="space-y-6" data-testid="category-banners-panel">
      <p className="text-xs text-slate-500 font-bold max-w-2xl">
        Banner slider at the top of a main-category page (for example Fashion or Vivah). Pick the tab and the category, then add banners.
        Layout order, sub-category heading and promotional sections stay in Category Landing.
      </p>

      <div className="flex flex-wrap gap-2" data-testid="category-banner-tab-switch">
        {[['mithilakart', 'Mithilakart tab'], ['mithilak', 'Mithilak tab']].map(([id, label]) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest border-2 transition-all ${
              tab === id ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-500 border-slate-200'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="flex gap-2 flex-wrap" data-testid="category-banner-category-tabs">
        {categories.map((c) => (
          <button
            key={idOf(c)}
            onClick={() => setCategoryId(idOf(c))}
            className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest border transition-all ${
              categoryId === idOf(c) ? 'bg-blue-500 text-white border-blue-500' : 'bg-white text-slate-500 border-slate-200'
            }`}
          >
            {c.name}
          </button>
        ))}
        {categories.length === 0 && <span className="text-sm text-slate-400 font-bold">No main categories yet — create one in Categories first.</span>}
      </div>

      {loading && <div className="flex justify-center py-16 text-slate-400 gap-2"><Loader2 className="animate-spin" /> Loading...</div>}

      {!loading && categoryId && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-black text-sm uppercase tracking-widest text-slate-700">Banners ({banners.length})</h2>
            <button onClick={() => open()} data-testid="category-add-banner" className="flex items-center gap-2 px-4 py-2 bg-blue-500 text-white rounded-xl text-[10px] font-black uppercase tracking-widest"><Plus size={14} /> Add Banner</button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {banners.map((banner) => (
              <div key={idOf(banner)} data-testid="category-banner-row" className="bg-white border border-slate-100 rounded-2xl overflow-hidden shadow-sm">
                <div className="relative h-28 bg-slate-100">
                  <img src={banner.imageUrl} alt={banner.title} className="w-full h-full object-cover" />
                  {banner.isActive === false && (
                    <span className="absolute top-2 left-2 px-2 py-1 rounded-lg bg-slate-800/80 text-white text-[9px] font-black uppercase tracking-widest">Hidden</span>
                  )}
                  <button onClick={() => toggle(banner)} aria-label="Toggle banner" className={`absolute top-2 right-2 p-1.5 rounded-lg ${banner.isActive !== false ? 'bg-green-500 text-white' : 'bg-slate-400 text-white'}`}>
                    {banner.isActive !== false ? <Eye size={14} /> : <EyeOff size={14} />}
                  </button>
                </div>
                <div className="p-3 space-y-2">
                  <h3 className="font-black text-sm text-slate-900">{banner.title}</h3>
                  <div className="flex gap-2">
                    <button onClick={() => open(banner)} className="flex-1 py-2 bg-slate-50 rounded-lg text-[10px] font-black uppercase flex items-center justify-center gap-1"><Edit2 size={12} /> Edit</button>
                    <button onClick={() => setDeleteTarget(banner)} aria-label="Delete banner" className="p-2 bg-red-50 text-red-500 rounded-lg"><Trash2 size={14} /></button>
                  </div>
                </div>
              </div>
            ))}
            {banners.length === 0 && <div className="col-span-full py-8 text-center text-slate-400 text-sm font-bold">No banners — the page simply skips the banner area.</div>}
          </div>
        </section>
      )}

      <Modal isOpen={modal} onClose={() => setModal(false)} title={editing ? 'Edit Banner' : 'Add Banner'} size="lg">
        <div className="space-y-3">
          <input value={form.title} onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))} placeholder="Title" className={inputCls} />
          <input value={form.subtitle} onChange={(e) => setForm((p) => ({ ...p, subtitle: e.target.value }))} placeholder="Subtitle (optional)" className={inputCls} />
          <div className="grid grid-cols-2 gap-3">
            <input value={form.ctaText} onChange={(e) => setForm((p) => ({ ...p, ctaText: e.target.value }))} placeholder="Button text (optional)" className={inputCls} />
            <input value={form.linkUrl} onChange={(e) => setForm((p) => ({ ...p, linkUrl: e.target.value }))} placeholder="Link e.g. /vendor/product-detail/…" className={inputCls} />
          </div>
          <ImageField label="Desktop / default image" value={form.imageUrl} onChange={(v) => setForm((p) => ({ ...p, imageUrl: v }))} />
          <ImageField label="Mobile image (optional)" value={form.mobileImageUrl} onChange={(v) => setForm((p) => ({ ...p, mobileImageUrl: v }))} />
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
          <button onClick={save} disabled={saving} data-testid="category-save-banner" className="w-full py-3 bg-blue-600 text-white rounded-xl text-xs font-black uppercase flex items-center justify-center gap-2">
            {saving ? <Loader2 className="animate-spin" size={16} /> : <Save size={16} />} Save Banner
          </button>
        </div>
      </Modal>

      <ConfirmDialog isOpen={Boolean(deleteTarget)} onClose={() => setDeleteTarget(null)} onConfirm={remove} type="delete" message="Delete this banner?" />
    </div>
  );
};

export default CategoryBannersPanel;
