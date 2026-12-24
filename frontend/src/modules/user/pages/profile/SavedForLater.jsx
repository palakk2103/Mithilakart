import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Bookmark, Search, Share2, ShoppingCart } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import LoginGate from '../../../../shared/components/LoginGate';
import useTabTheme from '../../../../shared/hooks/useTabTheme';
import { resolvedTabColours, useActiveTabThemes } from '../../../../shared/theme/tabThemes';
import useVendorStore from '../../../../store/useVendorStore';
import { fetchCartCount } from '../../utils/cartUtils';
import { SAVED_TAB_FLOW, SAVED_TAB_KEYS, SAVED_TAB_LABEL, useSavedForLater } from '../../utils/savedForLater';
import { MoveSavedModal, SavedCard } from '../../components/checkout/SavedForLater';
import SafePayments from '../../components/checkout/SafePayments';
import InfiniteScrollSentinel from '../../../../shared/components/InfiniteScrollSentinel';
import useIncremental from '../../../../shared/hooks/useIncremental';
import { useStatusBarColor } from '../../../../shared/hooks/useStatusBarColor';
import SearchActions from '../../../../shared/components/SearchActions';
import { useTranslation } from 'react-i18next';

const FLOW_TO_TAB = { mithilakart: 'mithilakart', quickshop: 'quick_shop', mithilak: 'mithilak', freshgrocery: 'groceries_fresh' };
const HOME = { mithilakart: '/home', quickshop: '/quick-shop', mithilak: '/mithilak', freshgrocery: '/fresh-grocery' };
// The two quick-commerce home pages sit on this repeating Mithila art; their saved list wears it too.
const ART_TABS = ['quick_shop', 'groceries_fresh'];

/**
 * Everything the shopper set aside from a cart. Each product is saved in ONE tab (the cart it came from) and is
 * listed only under that tab, with that tab's header colour, page colour, product-card frame and cart.
 */
const SavedForLaterPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const theme = useTabTheme();
  const themes = useActiveTabThemes();
  const { items, status } = useSavedForLater();

  const activeTab = FLOW_TO_TAB[theme.activeFlow] || 'mithilakart';
  const [tab, setTab] = useState(() => (SAVED_TAB_KEYS.includes(location.state?.tab) ? location.state.tab : activeTab));
  const [query, setQuery] = useState('');
  const { t } = useTranslation();
  const [moving, setMoving] = useState(null);
  const [cartCounts, setCartCounts] = useState({});

  const flow = SAVED_TAB_FLOW[tab];
  const colours = resolvedTabColours(flow, themes);
  const hex = colours?.primary || theme.primaryHex;
  const headerBackground = ['mithilak', 'quickshop'].includes(flow) ? `linear-gradient(to right, ${colours.primary}, ${colours.dark})` : colours.primary;
  useStatusBarColor(hex);

  const counts = useMemo(() => {
    const out = {};
    items.forEach((i) => { out[i.marketplaceTab] = (out[i.marketplaceTab] || 0) + 1; });
    return out;
  }, [items]);
  const total = items.length;

  // The selected chip comes to the middle of the strip so its whole name is readable.
  const strip = useRef(null);
  useEffect(() => {
    const el = strip.current;
    const chip = el?.querySelector('[aria-selected="true"]');
    if (!el || !chip) return;
    const s = el.getBoundingClientRect();
    const c = chip.getBoundingClientRect();
    el.scrollTo({ left: el.scrollLeft + (c.left - s.left) - (s.width - c.width) / 2, behavior: 'smooth' });
  }, [tab, status]);

  useEffect(() => {
    let alive = true;
    const update = async () => { const n = await fetchCartCount(tab); if (alive) setCartCounts((p) => ({ ...p, [tab]: n })); };
    update();
    window.addEventListener('cartUpdated', update);
    return () => { alive = false; window.removeEventListener('cartUpdated', update); };
  }, [tab]);

  const inTab = useMemo(() => items.filter((i) => i.marketplaceTab === tab), [items, tab]);
  const q = query.trim().toLowerCase();
  const shown = useMemo(() => (q ? inTab.filter((i) => `${i.name} ${i.brand || ''}`.toLowerCase().includes(q)) : inTab), [inTab, q]);
  const { visible, hasMore, more } = useIncremental(shown, 20, `${tab}|${q}`);

  const open = (item) => navigate('/product-detail', { state: { productId: item.productId, listingId: item.listingId, product: item } });
  const share = async () => {
    const text = inTab.map((i) => `${i.name} × ${i.quantity} — ₹${i.price}`).join('\n');
    try {
      if (navigator.share) await navigator.share({ title: `Saved for later — ${SAVED_TAB_LABEL[tab]}`, text });
      else { await navigator.clipboard.writeText(text); toast.success('List copied'); }
    } catch { /* share sheet closed */ }
  };
  const cartCount = cartCounts[tab] || 0;

  return (
    <div className="min-h-screen pb-10 relative" style={{ backgroundColor: colours.light }} data-testid="saved-later-page" data-tab={tab}>
      {ART_TABS.includes(tab) && (
        <div aria-hidden="true" data-testid="saved-later-art" className="fixed inset-0 pointer-events-none bg-repeat opacity-[0.05] select-none" style={{ backgroundImage: "url('/Screenshot 2026-07-17 130906.png')", backgroundSize: '360px' }} />
      )}
      <header data-testid="saved-later-header" className="sticky top-0 z-50 px-3 h-14 flex items-center gap-3 text-white shadow-sm" style={{ background: headerBackground }}>
        <button type="button" aria-label="Back" onClick={() => navigate(-1)} className="w-10 h-10 rounded-full bg-white shadow-sm flex items-center justify-center text-slate-800 active:scale-95">
          <ArrowLeft size={19} strokeWidth={2.5} />
        </button>
        <h1 className="flex-1 text-[17px] font-bold" data-testid="saved-later-title">Saved for Later{total ? ` (${total})` : ''}</h1>
        {inTab.length > 0 && <button type="button" aria-label="Share list" onClick={share} className="w-10 h-10 rounded-full flex items-center justify-center"><Share2 size={20} /></button>}
        <button type="button" aria-label="Cart" data-testid="saved-later-cart-btn" onClick={() => { useVendorStore.getState().setActiveFlow(flow); navigate('/cart'); }} className="relative w-10 h-10 rounded-full flex items-center justify-center">
          <ShoppingCart size={21} />
          {cartCount > 0 && <span className="absolute top-0 right-0 min-w-[18px] h-[18px] px-1 rounded-full bg-white text-[10.5px] font-bold flex items-center justify-center" style={{ color: hex }}>{cartCount}</span>}
        </button>
      </header>

      <main className="relative max-w-6xl mx-auto px-3 pt-3 flex flex-col gap-3">
        <div ref={strip} className="flex gap-2 overflow-x-auto no-scrollbar" role="tablist" aria-label="Saved for later sections" data-testid="saved-later-tabs">
          {SAVED_TAB_KEYS.map((k) => {
            const on = tab === k;
            const c = resolvedTabColours(SAVED_TAB_FLOW[k], themes)?.primary || hex;
            return (
              <button key={k} type="button" role="tab" aria-selected={on} data-testid={`saved-tab-${k}`} onClick={() => { setTab(k); setQuery(''); }}
                className="flex-shrink-0 h-10 px-4 rounded-full border text-[13px] font-bold bg-white"
                style={on ? { background: c, borderColor: c, color: '#fff' } : { color: '#475569', borderColor: '#e2e8f0' }}>
                {SAVED_TAB_LABEL[k]} ({counts[k] || 0})
              </button>
            );
          })}
        </div>

        <div className="relative flex items-center">
          <Search size={18} className="absolute left-3.5 text-slate-500" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('search.inSection', { section: 'Saved for Later' })} data-testid="saved-later-search"
            className="w-full h-12 rounded-full bg-white border border-slate-200 pl-11 pr-[72px] text-[14px] font-medium text-slate-800 outline-none focus:border-slate-400" />
          <SearchActions value={query} onChange={setQuery} className="absolute right-2.5" />
        </div>

        {status === 'loading' && !items.length && (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3 animate-pulse" aria-busy>
            {Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-64 rounded-xl bg-white" />)}
          </div>
        )}
        {status === 'error' && !items.length && <p className="text-center py-16 text-[14px] font-semibold text-slate-600">We could not load your saved items. Please check your connection and try again.</p>}

        {shown.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3 md:gap-4" data-testid="saved-later-grid">
            {visible.map((item) => (
              <SavedCard key={`${item.productId}:${item.marketplaceTab}`} item={item} onOpen={open} onMove={setMoving} accentHex={hex} className="w-full" />
            ))}
          </div>
        )}
        {hasMore && <InfiniteScrollSentinel onVisible={more} watch={visible.length} />}

        {status === 'ready' && !inTab.length && (
          <section data-testid="saved-later-empty" className="rounded-2xl bg-white border border-slate-200/70 flex flex-col items-center text-center px-6 py-10">
            <span className="w-16 h-16 rounded-full flex items-center justify-center" style={{ background: `${hex}1a`, color: hex }}><Bookmark size={30} /></span>
            <h2 className="mt-3 text-[16px] font-bold text-slate-900">Nothing saved for later in {SAVED_TAB_LABEL[tab]}</h2>
            <p className="text-[13.5px] text-slate-500 mt-1">In your cart, tap the delete icon on a product and choose Save for Later.</p>
            <button type="button" onClick={() => navigate(HOME[flow] || '/home')} className="mt-5 h-11 px-8 rounded-full text-white text-[14px] font-bold active:scale-95" style={{ background: hex }}>Start shopping</button>
          </section>
        )}
        {status === 'ready' && inTab.length > 0 && !shown.length && (
          <p data-testid="saved-later-no-match" className="text-center py-10 text-[14px] font-semibold text-slate-600">No saved item matches &ldquo;{query}&rdquo;.</p>
        )}

        {status === 'ready' && <SafePayments />}
      </main>
      <MoveSavedModal item={moving} onClose={() => setMoving(null)} />
    </div>
  );
};

const SavedForLater = () => (
  <LoginGate title="Saved for Later" cardTitle="Login to see your saved items" subtitle="Log in to view the items you have saved for later." icon={Bookmark}>
    <SavedForLaterPage />
  </LoginGate>
);

export default SavedForLater;
