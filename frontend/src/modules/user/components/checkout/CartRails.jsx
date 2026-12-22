import React, { useCallback, useEffect, useState } from 'react';
import { ChevronRight, Clock, Star, Flame, Moon, Heart, Zap, Bell, ThumbsUp, ShoppingBag } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { getCartRecommendations } from '../../services/cartApi';
import { removeFromWishlist as removeWishlistApi } from '../../services/userApi';
import useAccountStore from '../../../../store/useAccountStore';
import { getRecentlyViewed } from '../../utils/recentlyViewed';
import toast from 'react-hot-toast';
import RailCard from './RailCard';
import { addProductToCart, TAB_TO_COMMERCE_FLOW } from '../../utils/cartUtils';
import useVendorStore from '../../../../store/useVendorStore';

const TAB_LABEL = {
  mithilakart: 'Mithilakart',
  mithilak: 'Mithilak',
  quick_shop: 'Quick Shop',
  groceries_fresh: 'Fresh & Groceries',
};
const TAB_TO_FLOW = {
  mithilakart: 'mithilakart',
  mithilak: 'mithilak',
  quick_shop: 'quickshop',
  groceries_fresh: 'freshgrocery',
};

/** Move to Cart: adds to the item's own cart, takes it out of the wishlist, and shows the popup when that cart is not the one on screen. */
export const MoveToCart = ({ item, currentTab, accentHex, onDifferentCartAdded, onMoved }) => {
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
      if (currentTab && destTab !== currentTab && typeof onDifferentCartAdded === 'function') {
        onDifferentCartAdded(destTab);
      } else {
        toast.success('Added to your cart');
      }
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

/**
 * "Successfully Added!" popup for a product that went to a DIFFERENT cart than the one on screen.
 * "View Cart" selects that cart's tab first and then opens /cart, so the cart shown is always the one
 * the product was added to (never another tab's items under this tab's header).
 */
export const DestinationCartPopup = ({ tab, accentHex, onClose }) => {
  const navigate = useNavigate();
  if (!tab) return null;
  const destLabel = TAB_LABEL[tab] || 'Mithilakart';
  return (
    <div className="fixed inset-0 z-[1200] bg-black/55 flex items-center justify-center p-4" role="dialog" aria-modal="true" data-testid="destination-cart-popup" onClick={onClose}>
      <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl text-center space-y-4" onClick={(e) => e.stopPropagation()}>
        <div className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center text-white font-black" style={{ background: accentHex }}>
          <ShoppingBag size={22} />
        </div>
        <div>
          <h3 className="text-[17px] font-extrabold text-slate-900">Successfully Added!</h3>
          <p className="text-[13px] text-slate-600 mt-1">
            Your product has been added to your <span className="font-bold text-slate-900">{destLabel}</span> Cart.
          </p>
          <p className="inline-block mt-2.5 px-3 py-1 rounded-full bg-slate-100 text-[11.5px] font-bold text-slate-700">
            Destination Cart: {destLabel}
          </p>
        </div>
        <div className="flex gap-2.5 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 h-11 rounded-xl border border-slate-300 text-[13px] font-bold text-slate-700 bg-white active:scale-95"
          >
            Continue Shopping
          </button>
          <button
            type="button"
            data-testid="destination-view-cart"
            onClick={() => {
              onClose();
              useVendorStore.getState().setActiveFlow(TAB_TO_FLOW[tab] || 'mithilakart');
              navigate('/cart');
              // Already on /cart the route does not change, so go to the top where that cart's items are.
              window.scrollTo(0, 0);
            }}
            className="flex-1 h-11 rounded-xl text-white text-[13px] font-bold active:scale-95"
            style={{ background: accentHex }}
          >
            View Cart
          </button>
        </div>
      </div>
    </div>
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

const Rail = ({ railKey, title, tabs, items, accentHex, marketplaceTab, onOpen, onViewAll, onDifferentCartAdded, onMoved }) => {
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
            key={item.productId}
            item={item}
            onOpen={onOpen}
            currentTab={marketplaceTab}
            action={isWishlist ? <MoveToCart item={item} currentTab={marketplaceTab} accentHex={accentHex} onDifferentCartAdded={onDifferentCartAdded} onMoved={onMoved} /> : null}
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
  const [destPopupTab, setDestPopupTab] = useState(null);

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
  }, []);

  const shown = only ? rails.filter((r) => only.includes(r.key)) : rails;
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
          onDifferentCartAdded={(dTab) => setDestPopupTab(dTab)}
          onMoved={dropFromWishlistRail}
        />
        {injectHere && injectAfter.key === r.key && injectAfter.node}
        </React.Fragment>
      ))}

      <DestinationCartPopup tab={destPopupTab} accentHex={accentHex} onClose={() => setDestPopupTab(null)} />
    </div>
  );
};

export default CartRails;
