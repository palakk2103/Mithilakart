import { useState, useEffect, useCallback, useRef } from 'react';
import { categoriesApi, categoryLandingApi } from '../services/api';
import { extractList } from '../utils/mappers';
import { BannerBox, ManageBannersDialog } from './BannerKit';
import { useCreateTarget } from './useBannerActions';
import { Loader2, ImagePlus } from 'lucide-react';
import toast from 'react-hot-toast';

// Banners shown at the top of a main-category page (all four tabs).
// Section order, sub-category heading and promo sections stay in Category Landing.

const idOf = (o) => String(o?._id || o?.id || '');
const TABS = [['mithilakart', 'Mithilakart tab'], ['mithilak', 'Mithilak tab'], ['quick_shop', 'Quick Shop tab'], ['groceries_fresh', 'Fresh & Groceries tab']];
const fetchBanners = async (id) => {
  const { data, error } = await categoryLandingApi.get(id);
  return { banners: data?.banners || [], error };
};

const CategoryBannersPanel = () => {
  const [tab, setTab] = useState('mithilakart');
  const [categories, setCategories] = useState([]);
  const [categoryId, setCategoryId] = useState('');
  const [banners, setBanners] = useState([]);
  const [loading, setLoading] = useState(false);
  const [manageOpen, setManageOpen] = useState(false);
  const [focusId, setFocusId] = useState(null);
  const [creating, setCreating] = useState(false); // opened with "Create Banner" rather than the box's "Manage Banners"
  const target = useCreateTarget(fetchBanners);
  const scrollToBox = useRef(false); // bring the box into view once new banners are saved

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

  const load = useCallback(async (id, silent = false) => {
    if (!id) return;
    if (!silent) setLoading(true);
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

  const categoryName = categories.find((c) => idOf(c) === categoryId)?.name || 'Category';
  const tabLabel = TABS.find(([id]) => id === tab)[1];
  const openCreate = () => { target.reset(); setFocusId(null); setCreating(true); setManageOpen(true); };
  const openManage = (banner = null) => { setFocusId(banner ? idOf(banner) : null); setCreating(false); setManageOpen(true); };
  // New banners can be for another category than the one on screen: show that one.
  const afterSave = () => {
    if (!creating || target.createFor === categoryId) load(categoryId, true);
    else setCategoryId(target.createFor);
    if (creating) scrollToBox.current = true;
  };
  useEffect(() => {
    if (manageOpen || loading || !scrollToBox.current) return;
    const box = document.querySelector('[data-testid="category-group"]');
    if (!box) return;
    scrollToBox.current = false;
    box.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [banners, loading, manageOpen]);

  return (
    <div className="space-y-6" data-testid="category-banners-panel">
      <div className="flex flex-wrap justify-between gap-4 items-center">
        <p className="text-xs text-slate-500 font-bold max-w-2xl">
          Banner slider at the top of a main-category page (for example Fashion or Vivah). Pick the tab and the category to see its banners. “Create Banner” adds new banners on any category page; “Manage Banners” on the box changes the ones already there.
          Layout order, sub-category heading and promotional sections stay in Category Landing.
        </p>
        <button onClick={openCreate} disabled={!categories.length} data-testid="category-create-banner" className="flex items-center gap-2 px-6 py-2.5 bg-green-700 text-white rounded-full text-sm font-black hover:bg-green-800 disabled:opacity-40">
          <ImagePlus size={16} /> Create Banner
        </button>
      </div>

      <div className="flex flex-wrap gap-2" data-testid="category-banner-tab-switch">
        {TABS.map(([id, label]) => (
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
        <BannerBox
          testId="category-group"
          manageButton
          confirmHide
          title={`${categoryName} — page banners`}
          hint="Slider at the top of this category's page."
          banners={banners}
          defaultRatio="3:4"
          onChanged={() => load(categoryId, true)}
          onManage={openManage}
        />
      )}

      <ManageBannersDialog
        testId="category-manage"
        isOpen={manageOpen}
        onClose={() => setManageOpen(false)}
        title={creating ? `Create banner — ${tabLabel}` : `Manage banners — ${categoryName}`}
        createOnly={creating}
        notReady={creating && !target.ready}
        confirmHide
        focusId={focusId}
        targetLabel="Which category page?"
        targetOptions={categories.map((c) => ({ value: idOf(c), label: c.name }))}
        targetValue={creating ? target.createFor : categoryId}
        onTargetChange={target.setCreateFor}
        loading={!creating && loading}
        banners={creating ? target.banners : banners}
        defaultRatio="3:4"
        makePayload={(row, order) => ({ title: row.title, imageUrl: row.imageUrl, linkUrl: row.linkUrl || null, categoryId: creating ? target.createFor : categoryId, sortOrder: order, isActive: true })}
        onChanged={afterSave}
        linkPlaceholder="Link when tapped (optional) e.g. /vendor/product-detail/…"
      />
    </div>
  );
};

export default CategoryBannersPanel;
