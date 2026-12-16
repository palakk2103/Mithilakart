import { useState, useEffect, useCallback } from 'react';
import { bannersApi } from '../services/api';
import { extractList } from '../utils/mappers';
import { BannerBox, ManageBannersDialog } from './BannerKit';
import { Loader2, SlidersHorizontal } from 'lucide-react';
import toast from 'react-hot-toast';

const COMMERCE_FLOWS = [
  { id: 'standard', label: 'Mithilakart' },
  { id: 'quick_shop', label: 'Quick Shop' },
  { id: 'fresh_grocery', label: 'Fresh Grocery' },
  { id: 'mithilak', label: 'Mithilak' },
];

const HomeBannersPanel = () => {
  const [banners, setBanners] = useState([]);
  const [activeFlow, setActiveFlow] = useState('standard');
  const [loading, setLoading] = useState(true);
  const [manageOpen, setManageOpen] = useState(false);
  const [target, setTarget] = useState('home');
  const [focusId, setFocusId] = useState(null);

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
  const current = GROUPS.find((g) => g.id === target) || GROUPS[0];

  const manage = (place = 'home', banner = null) => {
    setTarget(place);
    setFocusId(banner ? String(banner._id || banner.id) : null);
    setManageOpen(true);
  };

  return (
    <div className="space-y-6" data-testid="home-banners-panel">
      <div className="flex flex-wrap justify-between gap-4 items-center">
        <p className="text-xs text-slate-500 font-bold max-w-2xl">
          Pick a tab. Each box shows every banner already added for that place (Home slider, Cart slider …). Use “Manage banners” to add new ones or change the existing ones: name, link, image, order, shape, hide, delete. Live after save.
        </p>
        <button onClick={() => manage('home')} data-testid="home-manage-banners" className="flex items-center gap-2 px-5 py-2.5 bg-slate-900 text-white rounded-xl text-[10px] font-black uppercase tracking-widest">
          <SlidersHorizontal size={14} /> Manage banners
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
          All banners in this section are hidden — shoppers currently see no banners here. Click “Hidden” under a banner to make it live.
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
              onManage={(b) => manage(g.id, b)}
            />
          ))}
        </div>
      )}

      <ManageBannersDialog
        testId="home-manage"
        isOpen={manageOpen}
        onClose={() => setManageOpen(false)}
        title={`Manage banners — ${flowLabel}`}
        focusId={focusId}
        targetLabel="Where should these banners show?"
        targetOptions={GROUPS.map((g) => ({ value: g.id, label: g.title }))}
        targetValue={current.id}
        onTargetChange={(v) => { setTarget(v); setFocusId(null); }}
        banners={inGroup(current.id)}
        defaultRatio={current.defaultRatio || null}
        defaultLabel={current.defaultLabel}
        confirmHide
        makePayload={(row, order) => ({ title: row.title, imageUrl: row.imageUrl, linkUrl: row.linkUrl || '/vendor/home', commerceFlow: activeFlow, placement: current.id, sortOrder: order, isActive: true })}
        onChanged={() => loadBanners(true)}
      />
    </div>
  );
};

export default HomeBannersPanel;
