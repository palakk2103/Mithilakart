import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Heart, ShoppingCart, Share2, Trash2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import LoginGate from '../../../../shared/components/LoginGate';
import useTabTheme from '../../../../shared/hooks/useTabTheme';
import { resolvedTabColours, useActiveTabThemes } from '../../../../shared/theme/tabThemes';
import useVendorStore from '../../../../store/useVendorStore';
import useAccountStore from '../../../../store/useAccountStore';
import { getWishlist, removeFromWishlist as removeWishlistApi } from '../../services/userApi';
import { getCartRecommendationRail } from '../../services/cartApi';
import { extractList, mapWishlistItem } from '../../utils/mappers';
import { fetchCartCount } from '../../utils/cartUtils';
import RailCard from '../../components/checkout/RailCard';
import CartRails, { MoveToCart, DestinationCartPopup } from '../../components/checkout/CartRails';
import SafePayments from '../../components/checkout/SafePayments';
import InfiniteScrollSentinel from '../../../../shared/components/InfiniteScrollSentinel';
import useIncremental from '../../../../shared/hooks/useIncremental';
import { useStatusBarColor } from '../../../../shared/hooks/useStatusBarColor';

const FLOW_TO_TAB = { mithilakart: 'mithilakart', quickshop: 'quick_shop', mithilak: 'mithilak', freshgrocery: 'groceries_fresh' };
const TAB_TO_FLOW = { mithilakart: 'mithilakart', quick_shop: 'quickshop', mithilak: 'mithilak', groceries_fresh: 'freshgrocery' };
const HOME = { mithilakart: '/home', quickshop: '/quick-shop', mithilak: '/mithilak', freshgrocery: '/fresh-grocery' };
const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'mithilakart', label: 'Mithilakart' },
  { key: 'quick_shop', label: 'Quick Shop' },
  { key: 'mithilak', label: 'Mithilak' },
  { key: 'groceries_fresh', label: 'Fresh & Groceries' },
];

// Tabs a wishlist item can be bought in: every tab it has a listing in, else the one it was saved from.
const TAB_KEYS = FILTERS.filter((f) => f.key !== 'all').map((f) => f.key);
const tabsOf = (i) => {
  const tabs = (i.listingsByTab ? Object.keys(i.listingsByTab) : []).filter((t) => TAB_KEYS.includes(t));
  if (tabs.length) return tabs;
  return i.marketplaceTab && TAB_KEYS.includes(i.marketplaceTab) ? [i.marketplaceTab] : [];
};

/**
 * One wishlist per account, whatever tab an item was saved from; the chips only
 * filter it. Prices, stock and the tab an item sells in come from the live listing.
 */
const WishlistPage = () => {
  const navigate = useNavigate();
  const theme = useTabTheme();
  const themes = useActiveTabThemes();
  const tab = FLOW_TO_TAB[theme.activeFlow] || 'mithilakart';
  const wishlist = useAccountStore((s) => s.wishlist);
  const setWishlist = useAccountStore((s) => s.setWishlist);
  const removeFromWishlist = useAccountStore((s) => s.removeFromWishlist);
  const [live, setLive] = useState({}); // productId -> live listing card
  const [status, setStatus] = useState('loading'); // loading | ready | error
  const [filter, setFilter] = useState('all');
  const [cartCounts, setCartCounts] = useState({}); // tab -> items in that tab's cart
  const [confirmItem, setConfirmItem] = useState(null); // item waiting for the "remove?" confirmation
const [destPopupTab, setDestPopupTab] = useState(null); // cart a "Move to cart" product went to, when not this tab's

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await getWishlist();
        if (cancelled) return;
        setWishlist(extractList(data).map((p) => mapWishlistItem(p)));
        const rail = await getCartRecommendationRail('wishlist', tab).catch(() => null);
        if (cancelled) return;
        setLive(Object.fromEntries((rail?.items || []).map((i) => [String(i.productId), i])));
        setStatus('ready');
      } catch {
        if (!cancelled) setStatus('error');
      }
    })();
    return () => { cancelled = true; };
  }, [setWishlist, tab]);

  // The page takes the look (header colour, buttons) and the cart of the tab being viewed. "All" belongs to
  // no single cart, so it keeps the current tab's look and shows no cart.
  const viewTab = filter === 'all' ? tab : filter;
  const viewFlow = TAB_TO_FLOW[viewTab] || theme.activeFlow;
  const colours = filter === 'all' ? null : resolvedTabColours(viewFlow, themes);
  const viewHex = colours?.primary || theme.primaryHex;
  const headerStyle = colours
    ? { background: ['mithilak', 'quickshop'].includes(viewFlow) ? `linear-gradient(to right, ${colours.primary}, ${colours.dark})` : colours.primary }
    : undefined;

  const cartCount = cartCounts[viewTab] || 0;
  // The phone's status bar wears the same colour as the header of the chip being viewed.
  useStatusBarColor(viewHex);

  // Selecting a chip brings it to the middle of the strip, so its whole name is readable.
  const chipStrip = useRef(null);
  useEffect(() => {
    const strip = chipStrip.current;
    const chip = strip?.querySelector('[aria-selected="true"]');
    if (!strip || !chip) return;
    const s = strip.getBoundingClientRect();
    const c = chip.getBoundingClientRect();
    strip.scrollTo({ left: strip.scrollLeft + (c.left - s.left) - (s.width - c.width) / 2, behavior: 'smooth' });
  }, [filter, status]);
  useEffect(() => {
    if (filter === 'all') return undefined;
    let alive = true;
    const update = async () => { const n = await fetchCartCount(viewTab); if (alive) setCartCounts((p) => ({ ...p, [viewTab]: n })); };
    update();
    window.addEventListener('cartUpdated', update);
    return () => { alive = false; window.removeEventListener('cartUpdated', update); };
  }, [filter, viewTab]);

  const items = useMemo(() => (Array.isArray(wishlist) ? wishlist : []).map((w) => {
    const id = String(w.productId || w.id);
    return live[id] ? { ...live[id], image: live[id].image || w.image } : { ...w, productId: id, unavailable: status === 'ready' };
  }), [wishlist, live, status]);

  // A product sold in several tabs is listed under each of them (with that tab's own price and cart).
  // One entry per (product, tab it is sold in). "All" lists every entry, so its number is the sum of the tab numbers.
  const entries = useMemo(() => items
    .flatMap((i) => {
      const tabs = tabsOf(i);
      if (!tabs.length) return [i];
      return tabs.map((t) => (i.listingsByTab?.[t] ? { ...i, ...i.listingsByTab[t], marketplaceTab: t } : { ...i, marketplaceTab: t }));
    })
    .sort((a, b) => TAB_KEYS.indexOf(a.marketplaceTab) - TAB_KEYS.indexOf(b.marketplaceTab)), [items]);
  const counts = useMemo(() => {
    const out = { all: entries.length };
    entries.forEach((e) => { if (e.marketplaceTab) out[e.marketplaceTab] = (out[e.marketplaceTab] || 0) + 1; });
    return out;
  }, [entries]);
  // Opened from a tab (say Quick Shop): that tab's chip is selected first, when it has items.
  const pickedDefault = useRef(false);
  useEffect(() => {
    if (pickedDefault.current || status !== 'ready') return;
    pickedDefault.current = true;
    // Opens on the tab you came from (even when it has nothing saved yet), not on All.
    setFilter(tab);
  }, [status, tab]);

  const shown = filter === 'all' ? entries : entries.filter((e) => e.marketplaceTab === filter);
  const { visible, hasMore, more } = useIncremental(shown, 20, filter);

  const remove = async (item) => {
    const before = useAccountStore.getState().wishlist;
    removeFromWishlist(item.productId);
    try {
      await removeWishlistApi(item.productId);
      toast.success('Removed from wishlist');
    } catch (err) {
      setWishlist(before);
      toast.error(err?.message || 'Could not remove this item');
    }
  };

  const open = (item) => navigate('/product-detail', { state: { productId: item.productId, listingId: item.listingId, product: item } });

  const share = async () => {
    const text = shown.map((i) => `${i.name} — ₹${i.price}`).join('\n');
    try {
      if (navigator.share) await navigator.share({ title: 'My Mithilakart wishlist', text });
      else { await navigator.clipboard.writeText(text); toast.success('Wishlist copied'); }
    } catch { /* share sheet closed */ }
  };

  return (
    <div className={`min-h-screen pb-10 ${colours ? '' : theme.primaryLightBg}`} style={colours ? { backgroundColor: colours.light } : undefined} data-testid="wishlist-page">
      <header data-testid="wishlist-header" className={`sticky top-0 z-50 px-3 h-14 flex items-center gap-3 text-white shadow-sm ${colours ? '' : theme.headerBg}`} style={headerStyle}>
        <button type="button" aria-label="Back" onClick={() => navigate(-1)} className="w-10 h-10 rounded-full bg-white shadow-sm flex items-center justify-center text-slate-800 active:scale-95">
          <ArrowLeft size={19} strokeWidth={2.5} />
        </button>
        <h1 className="flex-1 text-[17px] font-bold">My Wishlist{entries.length ? ` (${entries.length})` : ''}</h1>
        {items.length > 0 && <button type="button" aria-label="Share wishlist" onClick={share} className="w-10 h-10 rounded-full flex items-center justify-center"><Share2 size={20} /></button>}
        {filter !== 'all' && (
          <button type="button" aria-label="Cart" data-testid="wishlist-cart-btn" onClick={() => { useVendorStore.getState().setActiveFlow(viewFlow); navigate('/cart'); }} className="relative w-10 h-10 rounded-full flex items-center justify-center">
            <ShoppingCart size={21} />
            {cartCount > 0 && <span className="absolute top-0 right-0 min-w-[18px] h-[18px] px-1 rounded-full bg-white text-[10.5px] font-bold flex items-center justify-center" style={{ color: viewHex }}>{cartCount}</span>}
          </button>
        )}
      </header>

      <main className="max-w-6xl mx-auto px-3 pt-3 flex flex-col gap-4">
        {items.length > 0 && (
          <div ref={chipStrip} className="flex gap-2 overflow-x-auto no-scrollbar" role="tablist" aria-label="Filter wishlist">
            {/* Every tab always has its chip (with its own cart), whichever tab you came from. */}
            {FILTERS.map((f) => {
              const on = filter === f.key;
              return (
                <button key={f.key} type="button" role="tab" aria-selected={on} onClick={() => setFilter(f.key)}
                  className="flex-shrink-0 h-10 px-4 rounded-full border text-[13px] font-bold bg-white"
                  style={on ? { background: viewHex, borderColor: viewHex, color: '#fff' } : { color: '#475569', borderColor: '#e2e8f0' }}>
                  {f.label} ({counts[f.key] || 0})
                </button>
              );
            })}
          </div>
        )}

        {status === 'loading' && !items.length && (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3 animate-pulse" aria-busy>
            {Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-64 rounded-xl bg-white" />)}
          </div>
        )}

        {status === 'error' && !items.length && <p className="text-center py-16 text-[14px] font-semibold text-slate-600">We could not load your wishlist. Please check your connection and try again.</p>}

        {items.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3 md:gap-4" data-testid="wishlist-grid">
            {visible.map((item) => (
              <RailCard key={`${item.productId}:${item.marketplaceTab || ''}`} item={item.unavailable ? { ...item, stock: 0 } : item} onOpen={open} currentTab={viewTab} className="w-full" hideHeart
                // Adding from the wishlist moves the item: into the cart, out of the wishlist.
                action={<MoveToCart item={item} currentTab={viewTab} accentHex={viewHex} onDifferentCartAdded={setDestPopupTab} />}>
                <button type="button" aria-label={`Remove ${item.name} from wishlist`} data-testid="wishlist-delete" onClick={(e) => { e.stopPropagation(); setConfirmItem(item); }}
                  className="absolute top-1.5 right-1.5 md:top-2 md:right-2 z-10 w-6 h-6 md:w-7 md:h-7 rounded-full bg-white/90 shadow-sm flex items-center justify-center text-rose-600 active:scale-90">
                  <Trash2 size={12} />
                </button>
              </RailCard>
            ))}
          </div>
        )}
        {hasMore && <InfiniteScrollSentinel onVisible={more} watch={visible.length} />}

        {status === 'ready' && items.length > 0 && !shown.length && (
          <section data-testid="wishlist-tab-empty" className="rounded-2xl bg-white border border-slate-200/70 flex flex-col items-center text-center px-6 py-10">
            <span className="w-16 h-16 rounded-full flex items-center justify-center" style={{ background: `${viewHex}1a`, color: viewHex }}><Heart size={30} /></span>
            <h2 className="mt-3 text-[16px] font-bold text-slate-900">Nothing saved in {FILTERS.find((f) => f.key === filter)?.label} yet</h2>
            <p className="text-[13.5px] text-slate-500 mt-1">Tap the heart on any product here to save it.</p>
            <button type="button" onClick={() => navigate(HOME[viewFlow] || '/home')} className="mt-5 h-11 px-8 rounded-full text-white text-[14px] font-bold active:scale-95" style={{ background: viewHex }}>Start shopping</button>
          </section>
        )}

        {status === 'ready' && !items.length && (
          <section className="rounded-2xl bg-white border border-slate-200/70 flex flex-col items-center text-center px-6 py-12">
            <span className="w-20 h-20 rounded-full flex items-center justify-center" style={{ background: `${theme.primaryHex}1a`, color: theme.primaryHex }}><Heart size={38} /></span>
            <h2 className="mt-4 text-[18px] font-bold text-slate-900">Your wishlist is empty</h2>
            <p className="text-[14px] text-slate-500 mt-1">Tap the heart on any product to save it here.</p>
            <button type="button" onClick={() => navigate(HOME[theme.activeFlow] || '/home')} className="mt-6 h-12 px-9 rounded-full text-white text-[14px] font-bold active:scale-95" style={{ background: viewHex }}>Start shopping</button>
          </section>
        )}

        {status === 'ready' && (
          <CartRails
            marketplaceTab={viewTab}
            cartProductIds={items.map((i) => String(i.productId)).slice(0, 40)}
            accentHex={viewHex}
            only={['recommended', 'bestsellers', 'recently_viewed']}
          />
        )}
        {status === 'ready' && <SafePayments />}
      </main>
      {confirmItem && (
        <div className="fixed inset-0 z-[200] bg-black/50 flex items-center justify-center px-6" role="dialog" aria-modal="true" aria-label="Remove from wishlist" data-testid="wishlist-confirm" onClick={() => setConfirmItem(null)}>
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-[16px] font-bold text-slate-900">Remove from wishlist?</h2>
            <p className="mt-1.5 text-[13.5px] text-slate-600">Do you really want to remove <span className="font-semibold">{confirmItem.name}</span> from your wishlist?</p>
            <div className="mt-5 flex gap-3">
              <button type="button" data-testid="wishlist-confirm-no" onClick={() => setConfirmItem(null)} className="flex-1 h-11 rounded-full border border-slate-300 text-[14px] font-bold text-slate-700 active:scale-95">No, keep it</button>
              <button type="button" data-testid="wishlist-confirm-yes" onClick={() => { const it = confirmItem; setConfirmItem(null); remove(it); }} className="flex-1 h-11 rounded-full bg-rose-600 text-[14px] font-bold text-white active:scale-95">Yes, remove</button>
            </div>
          </div>
        </div>
      )}
      <DestinationCartPopup tab={destPopupTab} accentHex={viewHex} onClose={() => setDestPopupTab(null)} />
    </div>
  );
};

const Wishlist = () => (
  <LoginGate title="Wishlist" cardTitle="Login to see your wishlist" subtitle="Log in to view and manage the items you have saved." icon={Heart}>
    <WishlistPage />
  </LoginGate>
);

export default Wishlist;
