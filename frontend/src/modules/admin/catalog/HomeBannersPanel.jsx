import { useState, useEffect, useCallback, useRef } from 'react';
import { bannersApi } from '../services/api';
import { extractList } from '../utils/mappers';
import { BannerBox, ManageBannersDialog } from './BannerKit';
import { BANNER_PAGES } from '../../../shared/utils/bannerPages';
import { Loader2, ImagePlus } from 'lucide-react';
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
  const [creating, setCreating] = useState(false); // opened with "Create Banner" rather than a box's "Manage Banners"
  const scrollTo = useRef(null); // box to bring into view once banners are saved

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
  const inGroup = (id) => flowBanners.filter((b) => (b.placement === 'page' ? `page:${b.pageKey}` : (b.placement || 'home')) === id || (id === 'home' && b.placement === 'listing'));
  // Quick Shop and Fresh Grocery show ONE banner slider on their home page: the very top of the page ("Top banner" placement).
  // The ordinary "home" placement is not shown anywhere there, so it is not offered; only banners left over from before are listed
  // (so they can be deleted) while any exist.
  const GROUPS = isTopFlow
    ? [
        { id: 'tab_top', title: `${flowLabel} — Home banner`, hint: `Slider at the very top of the ${flowLabel} home page.`, defaultRatio: '3:4', defaultLabel: 'Portrait' },
        { id: 'cart', title: `${flowLabel} — Cart page slider`, hint: `Banners at the top of the cart when the ${flowLabel} cart is open.`, defaultRatio: '4:1', defaultLabel: 'Slim strip' },
        ...(inGroup('home').length ? [{ id: 'home', title: 'Old banners — not shown in the app', old: true, hint: `These were added before the Home banner above existed and no ${flowLabel} page shows them. Delete them, or re-add the images as Home banner.`, defaultRatio: null, defaultLabel: 'Original layout' }] : []),
      ]
    : [
        { id: 'home', title: `${flowLabel} — Home slider`, hint: `Banners at the top of the ${flowLabel} home page.`, defaultRatio: activeFlow === 'mithilak' ? '3:4' : null, defaultLabel: 'Original home layout' },
        { id: 'cart', title: `${flowLabel} — Cart page slider`, hint: `Banners at the top of the cart when the ${flowLabel} cart is open.`, defaultRatio: '4:1', defaultLabel: 'Slim strip' },
      ];
  // Every other page of the app: its box appears here once banners have been created on it.
  const PAGE_GROUPS = BANNER_PAGES.filter((p) => !p.flows || p.flows.includes(activeFlow)).map((p) => ({
    id: `page:${p.key}`, pageKey: p.key, title: `${flowLabel} — ${p.label}`, hint: `Banner slider on the ${p.label} in ${flowLabel}.`, defaultRatio: '16:9', defaultLabel: '16:9 Wide',
  }));
  const ALL = [...GROUPS, ...PAGE_GROUPS];
  const boxes = [...GROUPS, ...PAGE_GROUPS.filter((g) => inGroup(g.id).length)];
  // "Create Banner" opens with no place chosen; a box's "Manage Banners" opens on that box.
  const current = ALL.find((g) => g.id === target) || (creating ? null : GROUPS[0]);
  const places = creating ? ALL.filter((g) => !g.old) : ALL;
  const boxId = (g) => `home-group-${g.pageKey || g.id}`;

  const manage = (place = null, banner = null) => {
    setCreating(!place);
    setTarget(place || '');
    setFocusId(banner ? String(banner._id || banner.id) : null);
    setManageOpen(true);
  };

  useEffect(() => {
    if (manageOpen || !scrollTo.current) return;
    const box = document.querySelector(`[data-testid="${scrollTo.current}"]`);
    if (!box) return; // the saved banners are still loading
    scrollTo.current = null;
    box.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [banners, manageOpen]);

  return (
    <div className="space-y-6" data-testid="home-banners-panel">
      <div className="flex flex-wrap justify-between gap-4 items-center">
        <p className="text-xs text-slate-500 font-bold max-w-2xl">
          Pick a tab. Each box shows every banner already added for that page (Home, Cart, Wishlist …). “Create Banner” adds new banners on any page of the app; “Manage Banners” on a box changes the ones already there: name, link, image, order, shape, hide, delete. Live after save.
        </p>
        <button onClick={() => manage()} data-testid="home-create-banner" className="flex items-center gap-2 px-6 py-2.5 bg-green-700 text-white rounded-full text-sm font-black hover:bg-green-800">
          <ImagePlus size={16} /> Create Banner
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
          {boxes.map((g) => (
            <BannerBox
              key={`${activeFlow}-${g.id}`}
              testId={boxId(g)}
              manageButton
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
        title={creating ? `Create banner — ${flowLabel}` : `Manage banners — ${current?.title || flowLabel}`}
        createOnly={creating}
        manageOnly={!creating}
        focusId={focusId}
        targetLabel="Where should these banners show?"
        targetOptions={places.map((g) => ({ value: g.id, label: inGroup(g.id).length ? `${g.title} (${inGroup(g.id).length})` : g.title }))}
        targetValue={current?.id || ''}
        onTargetChange={(v) => { setTarget(v); setFocusId(null); }}
        banners={current ? inGroup(current.id) : []}
        defaultRatio={current?.defaultRatio || null}
        defaultLabel={current?.defaultLabel || 'Default shape'}
        confirmHide
        makePayload={(row, order) => ({ title: row.title, imageUrl: row.imageUrl, commerceFlow: activeFlow, sortOrder: order, isActive: true, ...(current.pageKey
          ? { placement: 'page', pageKey: current.pageKey, linkUrl: row.linkUrl || null }
          : { placement: current.id, linkUrl: row.linkUrl || '/vendor/home' }) })}
        onChanged={() => { if (current) scrollTo.current = boxId(current); loadBanners(true); }}
      />
    </div>
  );
};

export default HomeBannersPanel;
