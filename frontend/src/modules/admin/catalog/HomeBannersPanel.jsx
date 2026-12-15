import React, { useState, useEffect, useCallback } from 'react';
import { bannersApi } from '../services/api';
import { extractList } from '../utils/mappers';
import Modal from '../components/ui/Modal';
import { uploadCmsImage } from '../../../shared/services/uploadService';
import { clearPublicCache } from '../../../shared/api/publicCache';
import { BannerBox, AddBannersDialog } from './BannerKit';
import { Save, Loader2, Upload, Plus } from 'lucide-react';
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
  const [addOpen, setAddOpen] = useState(false);
  const [target, setTarget] = useState('home');

  const loadBanners = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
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

  // Category-page and listing-page banners have their own sections in Banner Manager.
  const flowBanners = banners.filter((b) => !b.categoryId && (b.commerceFlow || 'standard') === activeFlow);
  const flowLabel = COMMERCE_FLOWS.find((f) => f.id === activeFlow)?.label || '';
  const isTopFlow = ['quick_shop', 'fresh_grocery'].includes(activeFlow);
  const GROUPS = [
    { id: 'home', title: `${flowLabel} — Home slider`, hint: `Banners at the top of the ${flowLabel} home page.`, defaultRatio: activeFlow === 'mithilak' ? '3:4' : null, defaultLabel: 'Original home layout' },
    { id: 'cart', title: `${flowLabel} — Cart page slider`, hint: `Banners at the top of the cart when the ${flowLabel} cart is open.`, defaultRatio: '4:1', defaultLabel: 'Slim strip' },
    ...(isTopFlow ? [{ id: 'tab_top', title: `${flowLabel} — Top banner`, hint: 'Very top of the page, above everything else.', defaultRatio: '3:4', defaultLabel: 'Portrait' }] : []),
  ];
  const inGroup = (id) => flowBanners.filter((b) => (b.placement || 'home') === id || (id === 'home' && b.placement === 'listing'));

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
    const result = await bannersApi.update(editing._id || editing.id, payload);
    setSaving(false);
    if (result.error) {
      toast.error(result.error);
      return;
    }
    clearPublicCache(); // storefront tabs opened in this browser must show the edit right away
    toast.success('Banner updated');
    setModalOpen(false);
    loadBanners();
  };

  return (
    <div className="space-y-6" data-testid="home-banners-panel">
      <div className="flex flex-wrap justify-between gap-4 items-center">
        <p className="text-xs text-slate-500 font-bold max-w-2xl">
          Pick a tab. Each box below shows every banner already added for that place (Home slider, Cart slider …). Use “Add banner” to pick a place, see what is already there and add more. Live after save.
        </p>
        <button onClick={() => { setTarget('home'); setAddOpen(true); }} data-testid="home-add-banner" className="flex items-center gap-2 px-5 py-2.5 bg-slate-900 text-white rounded-xl text-[10px] font-black uppercase tracking-widest">
          <Plus size={14} /> Add banner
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
        <div className="space-y-4">
          {GROUPS.map((g) => (
            <BannerBox
              key={`${activeFlow}-${g.id}`}
              testId={`home-group-${g.id}`}
              title={g.title}
              hint={g.hint}
              banners={inGroup(g.id)}
              defaultRatio={g.defaultRatio}
              confirmHide
              onChanged={() => loadBanners(true)}
              onEdit={openEdit}
            />
          ))}
        </div>
      )}

      <AddBannersDialog
        testId="home-add"
        isOpen={addOpen}
        onClose={() => setAddOpen(false)}
        title={`Add banner — ${flowLabel}`}
        targetLabel="Where should these banners show?"
        targetOptions={GROUPS.map((g) => ({ value: g.id, label: g.title }))}
        targetValue={target}
        onTargetChange={setTarget}
        banners={inGroup(target)}
        defaultRatio={GROUPS.find((g) => g.id === target)?.defaultRatio || null}
        defaultLabel={GROUPS.find((g) => g.id === target)?.defaultLabel}
        confirmHide
        makePayload={(row, order) => ({ title: row.title, imageUrl: row.imageUrl, linkUrl: row.linkUrl || '/vendor/home', commerceFlow: activeFlow, placement: target, sortOrder: order, isActive: true })}
        onChanged={() => loadBanners(true)}
      />

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Edit Banner" size="lg">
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

    </div>
  );
};

export default HomeBannersPanel;
