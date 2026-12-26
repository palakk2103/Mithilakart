import React, { useCallback, useEffect, useState } from 'react';
import { ChevronRight, Clock, Star, Flame, Moon, Heart, Zap, Bell, ThumbsUp, ShoppingBag } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { getCartRecommendations } from '../../services/cartApi';
import { getWishlist, removeFromWishlist as removeWishlistApi } from '../../services/userApi';
import { extractList, mapWishlistItem } from '../../utils/mappers';
import { mergeWishlistLive, wishlistEntries } from '../../utils/wishlistTabs';
import useAccountStore from '../../../../store/useAccountStore';
import { getRecentlyViewed } from '../../utils/recentlyViewed';
import toast from 'react-hot-toast';
import RailCard from './RailCard';
import { addProductToCart, TAB_TO_COMMERCE_FLOW } from '../../utils/cartUtils';
import { showAddedToCart } from './AddedToCartPopup';


/** Move to Cart: adds to the item's own cart, takes it out of the wishlist, and shows the "Successfully Added!" popup. */
export const MoveToCart = ({ item, currentTab, accentHex, onMoved }) => {
  const [busy, setBusy] = useState(false);
  const move = async (e) => {
    e.stopPropagation();
    if (busy) return;
    setBusy(true);
    const destTab = item.marketplaceTab || currentTab || 'mithilakart';
    try {
      await addProductToCart({ ...item, marketplaceTab: destTab }, 1, TAB_TO_COMMERCE_FLOW[destTab]);
      // Only after the cart has it: a failed add must not lose the saved item.
      const productId = item.productId || item.id;
      try {
        await removeWishlistApi(productId);
        useAccountStore.getState().removeFromWishlist(productId);
        onMoved?.(productId);
      } catch {
        toast.error('Added to cart, but it could not be removed from your wishlist');
      }
      showAddedToCart(destTab, accentHex);
    } catch (err) {
      if (err?.code !== 'LOGIN_REQUIRED') toast.error(err?.message || 'Could not add to cart');
    } finally {
      setBusy(false);
    }
  };
  return (
    <button type="button" onClick={move} disabled={busy} data-testid="move-to-cart" className="w-full h-8 rounded-lg text-white text-[12px] font-bold disabled:opacity-70" style={{ background: accentHex }}>
      {busy ? 'Adding…' : 'Move to cart'}
    </button>
  );
};

/** Small coloured badge in front of each rail title, like the reference. */
const RAIL_ICONS = {
  recently_viewed: { Icon: Clock, bg: '#F59E0B' },
  bestsellers: { Icon: Star, bg: '#F59E0B' },
  highly_ordered: { Icon: Flame, bg: '#EF4444' },
  late_evening: { Icon: Moon, bg: '#2563EB' },
  wishlist: { Icon: Heart, bg: '#EF4444' },
  quick_grabs: { Icon: Zap, bg: '#F59E0B' },
  missed: { Icon: Bell, bg: '#EAB308' },
  recommended: { Icon: ThumbsUp, bg: '#2563EB' },
};

const RailIcon = ({ railKey }) => {
  const { Icon, bg } = RAIL_ICONS[railKey] || { Icon: ShoppingBag, bg: '#64748B' };
  return (
    <span className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: bg }}>
      <Icon size={13} className="text-white" fill="currentColor" strokeWidth={2.5} />
    </span>
  );
};

const Rail = ({ railKey, title, tabs, items, accentHex, marketplaceTab, onOpen, onViewAll, onMoved }) => {
  const [active, setActive] = useState(0);
  const tab = tabs ? tabs[Math.min(active, tabs.length - 1)] : null;
  const list = tab ? tab.items : items;
  const isWishlist = railKey === 'wishlist';
  if (!list.length) return null;
  const viewAll = () => onViewAll(railKey, tab?.key);
  return (
    <section className="rounded-2xl bg-white/70 border border-slate-200/60 p-3" data-rail={railKey}>
      <div className="flex items-center justify-between mb-2">
        <h2 className="flex items-center gap-2 text-[16px] font-bold text-slate-900"><RailIcon railKey={railKey} />{title}</h2>
        <button type="button" onClick={viewAll} className="min-h-[36px] pl-2 text-[13px] font-bold flex items-center" style={{ color: accentHex }}>
          View All <ChevronRight size={15} />
        </button>
      </div>
      {tabs && (
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar mb-2.5 -mx-0.5 px-0.5" role="tablist">
          {tabs.map((t, i) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={i === active}
              onClick={() => setActive(i)}
              className="flex-shrink-0 h-9 px-3.5 rounded-full text-[12.5px] font-bold whitespace-nowrap border"
              style={i === active ? { background: accentHex, borderColor: accentHex, color: '#fff' } : { color: '#475569', borderColor: '#e2e8f0' }}
            >
              {t.title}
            </button>
          ))}
        </div>
      )}
      <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-0.5">
        {list.map((item) => (
          <RailCard
            key={`${item.productId}:${item.marketplaceTab || ''}`}
            item={item.unavailable ? { ...item, stock: 0 } : item}
            onOpen={onOpen}
            currentTab={isWishlist ? marketplaceTab : null}
            action={isWishlist ? <MoveToCart item={item} currentTab={marketplaceTab} accentHex={accentHex} onMoved={onMoved} /> : null}
          />
        ))}
      </div>
      {tabs && (
        <div className="flex justify-center mt-3">
          <button type="button" onClick={viewAll} className="h-10 px-5 rounded-full border text-[13px] font-bold flex items-center gap-1 bg-white" style={{ borderColor: accentHex, color: accentHex }}>
            View More Products <ChevronRight size={14} />
          </button>
        </div>
      )}
    </section>
  );
};

/**
 * CART-1 recommendation rails (admin controls which, order, titles). `only`
 * limits them to some keys, for pages that show just a few (wishlist).
 */
const CartRails = ({ marketplaceTab, cartProductIds, accentHex, only = null, injectAfter = null }) => {
  const navigate = useNavigate();
  const [rails, setRails] = useState([]);
  const [saved, setSaved] = useState(null); // the whole wishlist, for the "My Wishlist" rail
  const hasWishlistRail = rails.some((r) => r.key === 'wishlist');

  useEffect(() => {
    if (!hasWishlistRail) return undefined;
    let cancelled = false;
    getWishlist()
      .then((data) => { if (!cancelled) setSaved(extractList(data).map((p) => mapWishlistItem(p))); })
      .catch(() => { /* the rail keeps the cards the server sent */ });
    return () => { cancelled = true; };
  }, [hasWishlistRail]);

  useEffect(() => {
    if (!marketplaceTab) return undefined;
    let cancelled = false;
    getCartRecommendations(marketplaceTab, { cart: cartProductIds, recent: getRecentlyViewed() })
      .then((data) => { if (!cancelled) setRails(data?.rails || []); })
      .catch(() => { if (!cancelled) setRails([]); });
    return () => { cancelled = true; };
    // Refetch only when the tab changes, so a card does not vanish the moment it is added.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [marketplaceTab]);

  const open = useCallback((item) => navigate('/product-detail', { state: { productId: item.productId, listingId: item.listingId, product: item } }), [navigate]);

  const viewAll = useCallback((railKey, sub) => {
    if (railKey === 'wishlist') {
      navigate('/profile/wishlist');
      return;
    }
    const params = new URLSearchParams({ tab: marketplaceTab });
    if (sub) params.set('sub', sub);
    navigate(`/picks/${railKey}?${params}`);
  }, [navigate, marketplaceTab]);

  const dropFromWishlistRail = useCallback((productId) => {
    setRails((list) => list.map((r) => (r.key === 'wishlist' ? { ...r, items: r.items.filter((i) => String(i.productId) !== String(productId)) } : r)));
    setSaved((list) => list && list.filter((i) => String(i.productId || i.id) !== String(productId)));
  }, []);

  // "My Wishlist" lists what the wishlist page lists: every saved product, once under each section it is
  // sold in, so both show the same number of cards.
  const full = rails.map((r) => {
    if (r.key !== 'wishlist' || !saved) return r;
    const live = Object.fromEntries((r.items || []).map((i) => [String(i.productId), i]));
    return { ...r, items: wishlistEntries(mergeWishlistLive(saved, live, 'ready')) };
  });
  const shown = only ? full.filter((r) => only.includes(r.key)) : full;
  // `injectAfter: { key, node }` puts an extra section right under that rail (at the top when the rail is not there).
  const injectHere = injectAfter?.node && shown.some((r) => r.key === injectAfter.key);
  if (!shown.length && !injectAfter?.node) return null;
  return (
    <div className="flex flex-col" style={{ gap: 'var(--cd-gap, 14px)' }} data-testid="cart-rails">
      {injectAfter?.node && !injectHere && injectAfter.node}
      {shown.map((r) => (
        <React.Fragment key={r.key}>
        <Rail
          key={r.key}
          railKey={r.key}
          title={r.title}
          tabs={r.tabs}
          items={r.items}
          accentHex={accentHex}
          marketplaceTab={marketplaceTab}
          onOpen={open}
          onViewAll={viewAll}
          onMoved={dropFromWishlistRail}
        />
        {injectHere && injectAfter.key === r.key && injectAfter.node}
        </React.Fragment>
      ))}
    </div>
  );
};

export default CartRails;
