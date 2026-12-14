import React, { useState, useEffect, useCallback } from 'react';
import { bannersApi } from '../services/api';
import { extractList } from '../utils/mappers';
import Modal from '../components/ui/Modal';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import { uploadCmsImage } from '../../../shared/services/uploadService';
import { clearPublicCache } from '../../../shared/api/publicCache';
import { Plus, Trash2, Edit2, Eye, EyeOff, Save, Loader2, Upload } from 'lucide-react';
import toast from 'react-hot-toast';

const COMMERCE_FLOWS = [
  { id: 'standard', label: 'Mithilakart' },
  { id: 'quick_shop', label: 'Quick Shop' },
  { id: 'fresh_grocery', label: 'Fresh Grocery' },
  { id: 'mithilak', label: 'Mithilak' },
];

const EMPTY = {
  title: '',
  imageUrl: '',
  linkUrl: '/vendor/home',
  commerceFlow: 'standard',
  placement: 'home',
  sortOrder: 0,
  isActive: true,
};

const HomeBannersPanel = () => {
  const [banners, setBanners] = useState([]);
  const [activeFlow, setActiveFlow] = useState('standard');
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadBanners = useCallback(async () => {
    setLoading(true);
    const { data, error } = await bannersApi.getAll();
    if (error) {
      toast.error(error);
      setBanners([]);
    } else {
      setBanners(extractList(data));
    }
    setLoading(false);
  }, []);

  useEffect(() => { loadBanners(); }, [loadBanners]);

  const flowBanners = banners
    // Category-page and listing-page banners have their own sections in Banner Manager.
    .filter((b) => !b.categoryId && (b.commerceFlow || 'standard') === activeFlow)
    .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));

  const openCreate = () => {
    setEditing(null);
    setForm({ ...EMPTY, commerceFlow: activeFlow, sortOrder: flowBanners.length });
    setModalOpen(true);
  };

  const openEdit = (banner) => {
    setEditing(banner);
    setForm({
      title: banner.title || '',
      imageUrl: banner.imageUrl || '',
      linkUrl: banner.linkUrl || '/vendor/home',
      commerceFlow: banner.commerceFlow || activeFlow,
      placement: banner.placement || 'home',
      sortOrder: banner.sortOrder ?? 0,
      isActive: banner.isActive !== false,
    });
    setModalOpen(true);
  };

  const handleUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadCmsImage(file);
      setForm((p) => ({ ...p, imageUrl: url }));
      toast.success('Banner image uploaded');
    } catch (err) {
      toast.error(err.message || 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async () => {
    if (!form.title.trim() || !form.imageUrl.trim()) {
      toast.error('Title and image are required');
      return;
    }
    setSaving(true);
    const payload = { ...form, sortOrder: Number(form.sortOrder) || 0 };
    const result = editing
      ? await bannersApi.update(editing._id || editing.id, payload)
      : await bannersApi.create(payload);
    setSaving(false);
    if (result.error) {
      toast.error(result.error);
      return;
    }
    clearPublicCache(); // storefront tabs opened in this browser must show the edit right away
    toast.success(editing ? 'Banner updated' : 'Banner created');
    setModalOpen(false);
    loadBanners();
  };

  const toggleActive = async (banner) => {
    const id = banner._id || banner.id;
    const hiding = banner.isActive !== false;
    // One mis-click here silently took every home banner off the storefront — ask first.
    if (hiding && !window.confirm(`Hide "${banner.title}" from the storefront?`)) return;
    const { error } = await bannersApi.update(id, { isActive: !hiding });
    if (error) toast.error(error);
    else {
      clearPublicCache();
      toast.success(hiding ? 'Banner hidden' : 'Banner is live again');
      loadBanners();
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    const { error } = await bannersApi.delete(deleteTarget._id || deleteTarget.id);
    if (error) toast.error(error);
    else {
      clearPublicCache();
      toast.success('Banner deleted');
      setDeleteTarget(null);
      loadBanners();
    }
  };

  return (
    <div className="space-y-6" data-testid="home-banners-panel">
      <div className="flex flex-wrap justify-between gap-4 items-center">
        <p className="text-xs text-slate-500 font-bold max-w-2xl">
          Home page carousels, cart page carousels and the Quick Shop / Fresh Grocery top banners for each tab. Live after save.
        </p>
        <button onClick={openCreate} data-testid="home-add-banner" className="flex items-center gap-2 px-5 py-2.5 bg-blue-500 text-white rounded-xl text-[10px] font-black uppercase tracking-widest">
          <Plus size={14} /> Add Banner
        </button>
      </div>

      <div className="flex gap-2 flex-wrap">
        {COMMERCE_FLOWS.map((flow) => (
          <button
            key={flow.id}
            onClick={() => setActiveFlow(flow.id)}
            className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest border transition-all ${
              activeFlow === flow.id ? 'bg-blue-500 text-white border-blue-500' : 'bg-white text-slate-500 border-slate-200'
            }`}
          >
            {flow.label}
          </button>
        ))}
      </div>

      {!loading && flowBanners.length > 0 && !flowBanners.some((b) => b.isActive !== false) && (
        <div className="px-4 py-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold">
          All banners in this section are hidden — shoppers currently see no banners here. Click the eye icon to make one live.
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-16 text-slate-400 gap-2"><Loader2 className="animate-spin" /> Loading...</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {flowBanners.map((banner) => (
            <div key={banner._id || banner.id} className="bg-white border border-slate-100 rounded-2xl overflow-hidden shadow-sm">
              <div className="relative h-32 bg-slate-100">
                <img src={banner.imageUrl} alt={banner.title} className="w-full h-full object-cover" />
                {banner.isActive === false && (
                  <span className="absolute top-2 left-2 px-2 py-1 rounded-lg bg-slate-800/80 text-white text-[9px] font-black uppercase tracking-widest">Hidden</span>
                )}
                <button
                  onClick={() => toggleActive(banner)}
                  title={banner.isActive !== false ? 'Live — click to hide' : 'Hidden — click to show'}
                  className={`absolute top-2 right-2 p-1.5 rounded-lg ${banner.isActive !== false ? 'bg-green-500 text-white' : 'bg-slate-400 text-white'}`}
                >
                  {banner.isActive !== false ? <Eye size={14} /> : <EyeOff size={14} />}
                </button>
              </div>
              <div className="p-4 space-y-2">
                <h3 className="font-black text-sm text-slate-900 flex items-center gap-2">{banner.title}{banner.placement === 'cart' && <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 text-[9px] font-black uppercase">Cart</span>}{banner.placement === 'tab_top' && <span className="px-2 py-0.5 rounded-md bg-blue-100 text-blue-800 text-[9px] font-black uppercase">Top banner</span>}</h3>
                <p className="text-[10px] text-slate-400 truncate">{banner.linkUrl || '—'}</p>
                <div className="flex gap-2 pt-2">
                  <button onClick={() => openEdit(banner)} className="flex-1 py-2 bg-slate-50 rounded-lg text-[10px] font-black uppercase flex items-center justify-center gap-1">
                    <Edit2 size={12} /> Edit
                  </button>
                  <button onClick={() => setDeleteTarget(banner)} className="p-2 bg-red-50 text-red-500 rounded-lg">
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            </div>
          ))}
          {flowBanners.length === 0 && (
            <div className="col-span-full py-12 text-center text-slate-400 text-sm font-bold">No banners for this flow yet</div>
          )}
        </div>
      )}

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Banner' : 'Create Banner'} size="lg">
        <div className="space-y-4">
          <input value={form.title} onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))} placeholder="Banner title" className="w-full border rounded-xl px-4 py-3 text-sm font-bold outline-none" />
          <input value={form.linkUrl} onChange={(e) => setForm((p) => ({ ...p, linkUrl: e.target.value }))} placeholder="Link URL e.g. /vendor/home" className="w-full border rounded-xl px-4 py-3 text-sm font-bold outline-none" />
          <div className="flex gap-2">
            <input value={form.imageUrl} onChange={(e) => setForm((p) => ({ ...p, imageUrl: e.target.value }))} placeholder="Image URL" className="flex-1 border rounded-xl px-4 py-3 text-sm font-bold outline-none" />
            <label className="flex items-center gap-2 px-4 py-3 bg-slate-100 rounded-xl cursor-pointer">
              {uploading ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />}
              <input type="file" accept="image/*" className="hidden" onChange={handleUpload} />
            </label>
          </div>
          {form.imageUrl && <img src={form.imageUrl} alt="" className="h-24 w-full object-cover rounded-xl" />}
          <label className="block text-[11px] font-black uppercase text-slate-500">
            Show on
            <select value={form.placement} onChange={(e) => setForm((p) => ({ ...p, placement: e.target.value }))} className="mt-1 w-full border rounded-xl px-4 py-3 text-sm font-bold outline-none">
              <option value="home">Tab home page</option>
              <option value="cart">Cart page carousel</option>
              {['quick_shop', 'fresh_grocery'].includes(form.commerceFlow) && (
                <option value="tab_top">Top banner - very top of the page, portrait 3:4 slider</option>
              )}
            </select>
            {form.placement === 'tab_top' && (
              <span className="block mt-1.5 text-[11px] font-semibold normal-case text-slate-500">
                Portrait image 3:4 (for example 900 x 1200 px). Shown as a slider above everything else on the {form.commerceFlow === 'fresh_grocery' ? 'Fresh & Groceries' : 'Quick Shop'} home; sort order decides the sequence.
              </span>
            )}
          </label>
          <input type="number" value={form.sortOrder} onChange={(e) => setForm((p) => ({ ...p, sortOrder: e.target.value }))} placeholder="Sort order" className="w-full border rounded-xl px-4 py-3 text-sm font-bold outline-none" />
          <label className="flex items-center gap-2 text-sm font-bold">
            <input type="checkbox" checked={form.isActive} onChange={(e) => setForm((p) => ({ ...p, isActive: e.target.checked }))} />
            Active
          </label>
          <button onClick={handleSave} disabled={saving} className="w-full py-3 bg-blue-600 text-white rounded-xl text-xs font-black uppercase flex items-center justify-center gap-2">
            {saving ? <Loader2 className="animate-spin" size={16} /> : <Save size={16} />}
            {saving ? 'Saving...' : 'Save Banner'}
          </button>
        </div>
      </Modal>

      <ConfirmDialog isOpen={Boolean(deleteTarget)} onClose={() => setDeleteTarget(null)} onConfirm={handleDelete} type="delete" message="Delete this banner?" />
    </div>
  );
};

export default HomeBannersPanel;
