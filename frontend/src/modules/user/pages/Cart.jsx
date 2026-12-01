import React, { useState, useEffect, useRef, useMemo } from 'react';
import { ShoppingCart, ArrowLeft, Heart, Trash2, X, MapPin, Clock, Plus, ChevronDown, ReceiptText, MoreVertical, RefreshCw, Share2 } from 'lucide-react';
import { Link, useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { formatPrice } from '../../../shared/utils/priceFormatter';
import { fetchCartItems, updateCartItemQuantity, removeCartItemById, clearCartForTab, addProductToCart, dispatchCartUpdated } from '../utils/cartUtils';
import useVendorStore from '../../../store/useVendorStore';
import { isAuthenticated as checkAuth, getUser } from '../../../shared/api/tokenStorage';
import { useLocation as useLiveLocation } from '../../../shared/context/LocationContext';
import { getDisplayAddress, useHydrateAddresses } from '../../../shared/hooks/useDeliverToAddress';
import toast from 'react-hot-toast';
import useAccountStore from '../../../store/useAccountStore';
import useTabTheme from '../../../shared/hooks/useTabTheme';
import { getWishlist, addToWishlist as addToWishlistApi, getPriceAlerts, subscribePriceAlert, unsubscribePriceAlert } from '../services/userApi';
import { getStorefrontConfig } from '../services/storefrontApi';
import { extractList, mapWishlistItem } from '../utils/mappers';
import { handleImageError } from '../../../shared/utils/imageUtils';
import { billFromCart, estimateBill } from '../utils/billing';
import BillSummary from '../components/checkout/BillSummary';
import FreeDeliveryBar from '../components/checkout/FreeDeliveryBar';
import CartLine from '../components/checkout/CartLine';
import { useCartDesign, CartDesignProvider, DesignSection, OrderedSections } from '../components/checkout/cartDesign';
import CartRails from '../components/checkout/CartRails';
import SafePayments from '../components/checkout/SafePayments';
import CartBannerCarousel from '../components/checkout/CartBannerCarousel';
import LoginRequiredCard from '../../../shared/components/LoginRequiredCard';
import { usePublicConfig } from '../../../shared/config/publicConfig';
import OpensInTimer from '../components/vendor/OpensInTimer';
import {
  CART_TAB_LABELS, CartOptionsMenu, MergeCartsModal, CartBulkConfirmModal,
  SaveCartModal, CartCouponModal, AlertsModal, ShareCartModal,
  CartHelpModal, ReturnPolicyModal, downloadShoppingListPdf
} from '../components/checkout/CartOptionsModals';

// Each shopping tab keeps its own cart; the switcher below lets the shopper reach the others.
const CART_TABS = [
  { tab: 'mithilakart', flow: 'mithilakart', label: 'Mithilakart' },
  { tab: 'mithilak', flow: 'mithilak', label: 'Mithilak' },
  { tab: 'quick_shop', flow: 'quickshop', label: 'Quick Shop' },
  { tab: 'groceries_fresh', flow: 'freshgrocery', label: 'Fresh & Groceries' },
];

const SAVED_CARTS_KEY = 'mk_saved_carts_v1';
const PRICE_ALERTS_KEY = 'mk_price_drop_alerts_v1';
const STOCK_ALERTS_KEY = 'mk_back_in_stock_alerts_v1';

const readJsonStore = (key, fallback = []) => {
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : fallback;
    return Array.isArray(parsed) ? parsed : fallback;
  } catch { return fallback; }
};

const Cart = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const routerLocation = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { location: liveLocation } = useLiveLocation();
  const { savedAddresses, selectedAddressId, deliveryMode, wishlist, addToWishlist: addToWishlistStore } = useAccountStore();
  useHydrateAddresses();
  const deliverTo = getDisplayAddress({ savedAddresses, selectedAddressId, liveLocation, deliveryMode });

  const theme = useTabTheme();
  const isMithilakFlow = theme.activeFlow === 'mithilak';
  const isQuickShopFlow = theme.activeFlow === 'quickshop';
  const isFreshGroceryFlow = theme.activeFlow === 'freshgrocery';
  const design = useCartDesign('cart');
  const accentHex = design.accent;
  const shopNowLink = isMithilakFlow ? '/mithilak' : (isFreshGroceryFlow ? '/fresh-grocery' : (isQuickShopFlow ? '/quick-shop' : '/vendor/home'));

  const [isAuthenticated, setIsAuthenticated] = useState(() => checkAuth('customer'));
  const [cartItems, setCartItems] = useState([]);
  const [cart, setCart] = useState(null);
  const [otherCartItemsByTab, setOtherCartItemsByTab] = useState({});
  const [mergedTabs, setMergedTabs] = useState([]);
  const [allowStandardMerge, setAllowStandardMerge] = useState(true);
  const [storeConfig, setStoreConfig] = useState(null);
  const [appliedCoupon, setAppliedCoupon] = useState('');
  const [couponMessage, setCouponMessage] = useState('');
  const [couponDiscount, setCouponDiscount] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeModal, setActiveModal] = useState(null); // 'merge' | 'save_later' | 'move_all_wishlist' | 'clear' | 'coupon' | 'price_drop' | 'back_in_stock' | 'share' | 'help' | 'policy'
  const [savedCarts, setSavedCarts] = useState(() => readJsonStore(SAVED_CARTS_KEY));
  const [priceDropIds, setPriceDropIds] = useState(() => readJsonStore(PRICE_ALERTS_KEY));

  useEffect(() => {
    if (!checkAuth('customer')) return;
    getPriceAlerts()
      .then((res) => {
        const list = (res?.alerts || res?.data?.alerts || []).map((a) => String(a.productId)).filter(Boolean);
        setPriceDropIds(list);
        localStorage.setItem(PRICE_ALERTS_KEY, JSON.stringify(list));
      })
      .catch(() => {});
  }, []);
  const [stockAlertIds, setStockAlertIds] = useState(() => readJsonStore(STOCK_ALERTS_KEY));
  const [shareToken, setShareToken] = useState(() => `${Date.now().toString(36)}`);
  const [loaded, setLoaded] = useState(false);
  const [busyLine, setBusyLine] = useState(null);
  const [itemToRemove, setItemToRemove] = useState(null);
  const [localWishlist, setLocalWishlist] = useState([]);
  const [tabCounts, setTabCounts] = useState({});
  const [showBill, setShowBill] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const { shopStatus } = usePublicConfig();
  const activeCartTab = cart?.marketplaceTab || (isFreshGroceryFlow ? 'groceries_fresh' : isQuickShopFlow ? 'quick_shop' : isMithilakFlow ? 'mithilak' : 'mithilakart');
  const closedStatus = shopStatus?.[activeCartTab];
  const isShopClosed = closedStatus?.open === false;

  const sharedList = useMemo(() => {
    const encoded = searchParams.get('shared');
    if (!encoded) return null;
    try {
      const json = decodeURIComponent(escape(atob(encoded)));
      const parsed = JSON.parse(json);
      return Array.isArray(parsed?.items) ? parsed : null;
    } catch { return null; }
  }, [searchParams]);

  const loadTabCounts = async (currentTab, currentItems) => {
    const entries = await Promise.all(CART_TABS.map(async ({ tab }) => {
      const { items } = tab === currentTab ? { items: currentItems } : await fetchCartItems(tab);
      return [tab, items];
    }));
    const counts = {};
    const byTab = {};
    entries.forEach(([tab, items]) => {
      counts[tab] = items.reduce((n, i) => n + (Number(i.qty) || 1), 0);
      if (tab !== currentTab) byTab[tab] = items;
    });
    setTabCounts(counts);
    setOtherCartItemsByTab(byTab);
  };

  const switchCartTab = (flow) => {
    useVendorStore.getState().setActiveFlow(flow);
    setLoaded(false);
    loadCart();
  };

  const loadCartSeq = useRef(0);
  const loadCart = async (attempt = 0) => {
    const seq = ++loadCartSeq.current;
    let retryScheduled = false;
    const expectedTab = activeCartTab;
    // Seed from session cache immediately so returning from Bestsellers/rails never flashes empty.
    if (attempt === 0 && cartItems.length === 0) {
      try {
        const cached = sessionStorage.getItem(`mk_cart_cache_${expectedTab}`);
        if (cached) {
          const parsed = JSON.parse(cached);
          if (Array.isArray(parsed?.items) && parsed.items.length > 0 && Date.now() - (parsed.at || 0) < 120000) {
            setCartItems(parsed.items);
            if (parsed.cart) setCart(parsed.cart);
            setLoaded(true);
          }
        }
      } catch { /* ignore */ }
    }
    try {
      const { items, cart: fetched, failed, tab } = await fetchCartItems(expectedTab);
      // A slower, older response must not overwrite a newer one.
      if (seq !== loadCartSeq.current) return;
      if (failed) {
        // Busy server / weak network: retry quietly, never show a cart that only looks empty.
        if (attempt < 2) { retryScheduled = true; setTimeout(() => loadCart(attempt + 1), 1200 * (attempt + 1)); return; }
        setLoadFailed(true);
        return;
      }
      setLoadFailed(false);
      setCartItems(items);
      setCart(fetched);
      try {
        sessionStorage.setItem(`mk_cart_cache_${tab || expectedTab}`, JSON.stringify({ items, cart: fetched, at: Date.now() }));
      } catch { /* ignore */ }
      loadTabCounts(tab, items);
    } catch (e) {
      console.error('Failed to load cart', e);
    } finally {
      if (seq === loadCartSeq.current && !retryScheduled) setLoaded(true);
    }
  };

  const loadWishlistItems = async () => {
    try {
      const data = await getWishlist();
      const items = extractList(data).map((p) => mapWishlistItem(p));
      setLocalWishlist(items.length > 0 ? items : (Array.isArray(wishlist) ? wishlist : []));
    } catch {
      setLocalWishlist(Array.isArray(wishlist) ? wishlist : []);
    }
  };

  useEffect(() => {
    if (!isAuthenticated) { setLoaded(true); return undefined; }
    loadCart();
    loadWishlistItems();
    getStorefrontConfig().then(setStoreConfig).catch(() => {});
    const onCartUpdated = () => loadCart();
    window.addEventListener('cartUpdated', onCartUpdated);
    return () => window.removeEventListener('cartUpdated', onCartUpdated);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, theme.activeFlow, routerLocation.key]);

  // Re-sync auth when returning from login / after logout in another tab
  useEffect(() => {
    const syncAuthState = () => setIsAuthenticated(checkAuth('customer'));
    window.addEventListener('customer-auth-changed', syncAuthState);
    window.addEventListener('focus', syncAuthState);
    return () => {
      window.removeEventListener('customer-auth-changed', syncAuthState);
      window.removeEventListener('focus', syncAuthState);
    };
  }, []);

  // Combined items when other carts are merged; original cartItems remain untouched until checkout.
  const effectiveItems = useMemo(() => {
    if (!mergedTabs.length) return cartItems;
    const extras = mergedTabs.flatMap((tKey) => {
      const list = otherCartItemsByTab[tKey] || [];
      return list
        .filter((it) => allowStandardMerge || (tKey !== 'quick_shop' && tKey !== 'groceries_fresh'))
        .map((it) => ({
          ...it,
          mergedFromTab: tKey,
          mergedFromLabel: CART_TAB_LABELS[tKey] || tKey,
        }));
    });
    return [...cartItems, ...extras];
  }, [cartItems, mergedTabs, otherCartItemsByTab, allowStandardMerge]);

  const bill = useMemo(() => {
    if (mergedTabs.length > 0 || couponDiscount > 0) {
      return estimateBill(effectiveItems, storeConfig || {}, couponDiscount, activeCartTab, 0);
    }
    return billFromCart(cart, effectiveItems.length);
  }, [mergedTabs.length, couponDiscount, effectiveItems, storeConfig, activeCartTab, cart]);
  const limitMessage = cart?.limits?.message;
  const user = getUser('customer');
  const hasAddress = deliverTo.source === 'live' || deliverTo.source === 'saved';
  const belowMinimum = bill && bill.minOrderAmount > 0 && bill.subtotal < bill.minOrderAmount;

  const changeQuantity = async (item, delta) => {
    if (busyLine) return;
    setBusyLine(item.cartId);
    try {
      await updateCartItemQuantity(item, delta);
      await loadCart();
    } catch (e) {
      // The server states the limit ("Limited quantity due to high demand…") — show it as-is.
      toast.error(e?.message || 'Could not update quantity');
      await loadCart();
    } finally {
      setBusyLine(null);
    }
  };

  const handleConfirmRemove = async (moveToWishlist) => {
    if (!itemToRemove) return;
    const target = itemToRemove;
    setItemToRemove(null);

    if (moveToWishlist) {
      try {
        const prodId = target.productId || target.id;
        if (!prodId) throw new Error('Product ID missing');
        await addToWishlistApi(prodId, target.marketplaceTab || cart?.marketplaceTab);
        const prod = { id: prodId, name: target.name, price: target.price, image: target.image, brand: target.brand };
        if (typeof addToWishlistStore === 'function' && !(Array.isArray(wishlist) && wishlist.some((w) => String(w.id) === String(prodId)))) {
          addToWishlistStore(prod);
        }
        setLocalWishlist((prev) => (prev.some((w) => w.id === prod.id) ? prev : [prod, ...prev]));
        toast.success('Moved to wishlist');
      } catch (err) {
        // Keep the item in the cart: don't lose it when the wishlist save failed.
        toast.error(err?.message || 'Could not add to wishlist');
        return;
      }
    }

    try {
      await removeCartItemById(target.cartId || target.itemKey || target.productId || target.id);
    } catch (err) {
      toast.error(err?.message || 'Could not remove item');
    }
    await loadCart();
  };

  const eta = (() => {
    const mins = cartItems.map((i) => Number(i.deliveryPromiseMinutes)).filter(Boolean);
    return mins.length ? `ETA in ${Math.min(...mins)}–${Math.max(...mins) + 15} min` : null;
  })();

  const minimumHint = belowMinimum
    ? `Minimum order value is ${formatPrice(bill.minOrderAmount)}. Add ${formatPrice(bill.minOrderAmount - bill.subtotal)} more to check out.`
    : '';

  const proceed = () => {
    // Late-night closed tab: block proceeding to checkout & payment.
    if (isShopClosed) {
      toast.error(closedStatus?.message || 'We are closed right now. Orders open again at 6:00 AM.');
      return;
    }
    // The button is never faded out; tapping it explains what is missing instead.
    if (belowMinimum) { toast.error(minimumHint); return; }
    if (!hasAddress) { navigate('/profile/addresses'); return; }
    navigate('/vendor/checkout');
  };

  const tabSwitcher = isAuthenticated && loaded && CART_TABS.some(({ tab, flow }) => flow !== theme.activeFlow && tabCounts[tab] > 0) ? (
    <nav aria-label="Your carts" className="cd-card !py-3 !px-3.5 flex flex-col gap-2.5 border border-slate-200/80 shadow-xs">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="w-6 h-6 rounded-full flex items-center justify-center text-white shadow-xs" style={{ background: accentHex }}>
            <ShoppingCart size={12} />
          </span>
          <p className="text-[13px] font-extrabold tracking-tight cd-heading">
            {effectiveItems.length === 0 ? 'You have items in other carts' : 'Your other carts'}
          </p>
        </div>
        {mergedTabs.length > 0 && (
          <button
            type="button"
            onClick={() => { setMergedTabs([]); toast.success('Merged carts reverted'); }}
            className="text-[11px] font-extrabold text-rose-600 bg-rose-50 border border-rose-200 px-2.5 py-1 rounded-full flex items-center gap-1 active:scale-95"
          >
            <RefreshCw size={11} /> Revert Merge ({mergedTabs.length})
          </button>
        )}
      </div>
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5">
        {CART_TABS.filter(({ tab, flow }) => flow !== theme.activeFlow && tabCounts[tab] > 0).map(({ tab, flow, label }) => {
          const isMerged = mergedTabs.includes(tab);
          return (
            <button
              key={tab}
              type="button"
              onClick={() => switchCartTab(flow)}
              className={`flex-shrink-0 h-9 px-3 rounded-full border text-[12.5px] font-bold flex items-center gap-1.5 active:scale-95 transition-transform ${
                isMerged ? 'bg-sky-50 border-sky-300 text-sky-900' : 'bg-white border-slate-300 text-slate-800'
              }`}
            >
              <span>{label}</span>
              <span className="min-w-[20px] h-[20px] px-1 rounded-full text-white text-[11px] font-extrabold flex items-center justify-center" style={{ background: accentHex }}>{tabCounts[tab]}</span>
            </button>
          );
        })}
      </div>
    </nav>
  ) : null;

  // Every section of the page, keyed like the admin's "Cart Pages Design" screen.
  const sectionEls = {
    tabSwitcher: <DesignSection id="tabSwitcher" plain>{tabSwitcher}</DesignSection>,

    banner: <DesignSection id="banner" plain><CartBannerCarousel flow={theme.activeFlow} /></DesignSection>,

    address: (
      <DesignSection id="address">
        <section className="cd-card flex items-start gap-2">
          <MapPin size={20} className="flex-shrink-0 mt-0.5" style={{ color: accentHex }} fill="currentColor" />
          <div className="flex-1 min-w-0">
            <p className="text-[15.5px] font-bold cd-heading leading-tight">{design.title('address', hasAddress ? t('cart.deliverToHome') : t('cart.deliveryAddress'))}</p>
            <p className="text-[13px] mt-1 leading-snug line-clamp-2 cd-text">
              {hasAddress
                ? <>{user?.name ? <span className="font-semibold">{user.name} | </span> : null}{deliverTo.label}</>
                : t('cart.loginAddAddress')}
            </p>
          </div>
          <div className="flex flex-col items-end gap-1 flex-shrink-0">
            <button
              type="button"
              onClick={() => navigate('/profile/addresses')}
              className="px-3 h-8 cd-btn border text-[12px] font-bold active:scale-95 transition-transform bg-white"
              style={{ borderColor: accentHex, color: accentHex }}
            >
              {hasAddress ? t('auto.change') : t('cart.addAddress')}
            </button>
            {eta && (
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-emerald-50 text-emerald-700 text-[10.5px] font-bold whitespace-nowrap">
                <Clock size={10} /> {eta}
              </span>
            )}
          </div>
        </section>
      </DesignSection>
    ),

    items: (
      <DesignSection id="items">
        <section className="cd-card">
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <h2 className="flex items-center gap-2 text-[16px] font-bold cd-heading">
              <ShoppingCart size={19} /> {design.title('items', 'Your Cart Items')} ({effectiveItems.length})
            </h2>
            {mergedTabs.length > 0 && (
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 border border-sky-200">
                Merged Cart
              </span>
            )}
          </div>
          <div className="divide-y divide-slate-100">
            {effectiveItems.map((item) => (
              <div key={`${item.mergedFromTab || activeCartTab}-${item.cartId}`} className="cd-row">
                <CartLine
                  item={item}
                  editable={!item.mergedFromTab}
                  busy={busyLine === item.cartId}
                  limitMessage={limitMessage}
                  onIncrease={() => changeQuantity(item, 1)}
                  onDecrease={() => changeQuantity(item, -1)}
                  onRemove={() => setItemToRemove(item)}
                />
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between gap-3 pt-2 mt-1 border-t border-slate-100">
            <p className="text-[14px] font-bold cd-heading min-h-[36px] flex items-center">Continue Shopping</p>
            <Link
              to={shopNowLink}
              className="inline-flex items-center gap-1.5 px-4 h-10 cd-btn text-white text-[13.5px] font-bold active:scale-95 transition-transform"
              style={{ background: accentHex }}
            >
              <Plus size={15} /> Add More Items
            </Link>
          </div>
        </section>
      </DesignSection>
    ),

    freeDelivery: <DesignSection id="freeDelivery" plain><FreeDeliveryBar bill={bill} /></DesignSection>,

    // One tappable row on phones; the full bill sits in the right column on desktop.
    priceDetails: (
      <DesignSection id="priceDetails" className="md:hidden">
        <div className="cd-card">
          <button
            type="button"
            aria-expanded={showBill}
            onClick={() => setShowBill((v) => !v)}
            className="w-full flex items-center justify-between min-h-[44px] text-left"
          >
            <span className="flex items-center gap-2 text-[16px] font-bold cd-heading"><ReceiptText size={19} /> {design.title("priceDetails", "Price Details")}</span>
            <span className="flex items-center gap-1.5 text-[15px] font-extrabold text-slate-900">
              {bill ? formatPrice(bill.total, bill.total % 1 !== 0) : '—'}
              <ChevronDown size={16} className={`text-slate-500 transition-transform ${showBill ? 'rotate-180' : ''}`} />
            </span>
          </button>
          {showBill && <div className="mt-2"><BillSummary bill={bill} bare title={design.title('priceDetails', 'Price Details')} /></div>}
        </div>
      </DesignSection>
    ),

    rails: (
      <DesignSection id="rails" plain>
        <CartRails marketplaceTab={cart?.marketplaceTab} cartProductIds={cartItems.map((i) => String(i.productId || i.id))} accentHex={accentHex} />
      </DesignSection>
    ),

    safePayments: <DesignSection id="safePayments" plain><SafePayments title={design.title('safePayments')} /></DesignSection>,
  };

  return (
    <CartDesignProvider design={design}>
      <div className={`min-h-screen pb-24 font-sans text-slate-800 flex flex-col relative ${design.rootClass}`} style={design.rootStyle}>
        {/* Header */}
        <header className={`sticky top-0 z-[100] px-3 h-[52px] flex items-center justify-between ${design.headerClass}`} style={design.headerStyle}>
          <button
            type="button"
            aria-label="Back"
            onClick={() => navigate(-1)}
            className="w-10 h-10 rounded-full bg-white shadow-sm flex items-center justify-center text-slate-800 active:scale-95 transition-transform"
          >
            <ArrowLeft size={19} strokeWidth={2.5} />
          </button>
          <h1 className="text-[17px] font-bold">{t('nav.cart')}</h1>
          <button
            type="button"
            aria-label="Cart Options"
            data-testid="cart-options-btn"
            onClick={() => setMenuOpen(true)}
            className="w-10 h-10 rounded-full flex items-center justify-center hover:bg-white/15 active:scale-95 transition-transform"
          >
            <MoreVertical size={20} />
          </button>
        </header>

        {sharedList && (
          <div className="mx-3 mt-3 p-4 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-[15px] font-extrabold text-slate-900">Shared Shopping List ({sharedList.items.length} items)</h2>
                <p className="text-[12px] text-slate-500">Review items and add them to your own cart. Prices &amp; stock are revalidated on add.</p>
              </div>
              <button
                type="button"
                onClick={() => { searchParams.delete('shared'); setSearchParams(searchParams, { replace: true }); }}
                className="p-1.5 rounded-full text-slate-400 hover:bg-slate-100"
              >
                <X size={16} />
              </button>
            </div>
            <div className="divide-y divide-slate-100 max-h-60 overflow-y-auto">
              {sharedList.items.map((si, idx) => (
                <div key={`${si.id}-${idx}`} className="py-2 flex items-center gap-3">
                  <img src={si.image} alt="" className="w-11 h-11 rounded-lg object-contain bg-slate-50" onError={handleImageError} />
                  <div className="flex-1 min-w-0">
                    <p className="text-[13px] font-bold text-slate-900 truncate">{si.name}</p>
                    <p className="text-[11.5px] text-slate-500">Qty: {si.qty || 1} · {formatPrice(si.price)}</p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await addProductToCart({ productId: si.id, marketplaceTab: si.tab || activeCartTab, name: si.name, price: si.price }, si.qty || 1);
                        toast.success(`Added ${si.name} to your cart`);
                        loadCart();
                      } catch (err) {
                        if (err?.code !== 'LOGIN_REQUIRED') toast.error(err?.message || 'Unavailable');
                      }
                    }}
                    className="px-3 h-8 rounded-lg text-white text-[11.5px] font-bold"
                    style={{ background: accentHex }}
                  >
                    Add
                  </button>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={async () => {
                let added = 0;
                for (const si of sharedList.items) {
                  try {
                    await addProductToCart({ productId: si.id, marketplaceTab: si.tab || activeCartTab, name: si.name, price: si.price }, si.qty || 1);
                    added += 1;
                  } catch { /* skip out-of-stock/unavailable */ }
                }
                if (added > 0) {
                  toast.success(`Added ${added} items to your cart`);
                  loadCart();
                } else {
                  toast.error('No available items could be added');
                }
              }}
              className="w-full h-10 rounded-xl text-white text-[13px] font-bold"
              style={{ background: accentHex }}
            >
              Add All Available Products to My Cart
            </button>
          </div>
        )}

        {!isAuthenticated ? (
          <LoginRequiredCard message="Please login to continue checkout" title="Login to see your cart" subtitle="Your cart is empty until you log in. Log in to add items and check out." icon={ShoppingCart} />
        ) : loadFailed && !cartItems.length ? (
          <div className="flex flex-col items-center text-center px-6 py-16" role="alert" data-testid="cart-load-failed">
            <p className="text-[16px] font-bold text-slate-900">We could not load your cart</p>
            <p className="text-[14px] text-slate-500 mt-1">Your items are safe. Please check your connection and try again.</p>
            <button type="button" onClick={() => { setLoaded(false); loadCart(); }} className="mt-5 h-12 px-8 cd-btn text-white font-bold text-[14px]" style={{ background: accentHex }}>Try again</button>
          </div>
        ) : !loaded ? (
          <div className="mt-3 flex flex-col animate-pulse" style={{ gap: 'var(--cd-gap)', padding: '0 var(--cd-px)' }} aria-busy>
            <div className="h-16 rounded-xl bg-white" />
            <div className="h-36 rounded-xl bg-white" />
            <div className="h-40 rounded-xl bg-white" />
          </div>
        ) : cartItems.length === 0 ? (
          <>
            {tabSwitcher && <div style={{ padding: '8px var(--cd-px) 0' }}>{tabSwitcher}</div>}
            <div className="flex-1 flex flex-col items-center justify-center px-6 py-16 text-center">
              <div className="w-24 h-24 rounded-full bg-white shadow-sm flex items-center justify-center mb-5">
                <ShoppingCart size={40} className="text-slate-400" />
              </div>
              <h2 className="text-[18px] font-bold text-slate-900">{t('cart.empty')}</h2>
              <p className="text-[14px] text-slate-500 mt-1.5 mb-7">{t('cart.emptySubtitle')}</p>
              <Link to={shopNowLink} className="px-10 h-12 inline-flex items-center cd-btn text-white font-bold text-[14px] active:scale-95 transition-transform" style={{ background: accentHex }}>
                {t('cart.shopNow')}
              </Link>
            </div>
          </>
        ) : (
          <div className="mt-2 md:grid md:grid-cols-3 md:gap-6 md:max-w-6xl md:mx-auto md:w-full md:py-4 md:items-start" style={{ padding: '0 var(--cd-px)', paddingTop: 8 }}>
            <div className="md:col-span-2 flex flex-col" style={{ gap: 'var(--cd-gap)' }}>
              <OrderedSections design={design} elements={sectionEls} />
            </div>

            <div className="hidden md:block md:col-span-1 space-y-3 md:sticky md:top-20">
              {isShopClosed && (
                <div className="rounded-xl bg-[#151833] text-white p-3.5 text-center border border-amber-400/30 shadow-sm">
                  <p className="text-[13px] font-extrabold text-amber-300">Closed for the day!</p>
                  <p className="text-[11.5px] text-slate-200 mt-0.5">{closedStatus?.message || 'Orders open again at 6:00 AM.'}</p>
                  {closedStatus?.opensAt && <div className="mt-2 flex justify-center"><OpensInTimer opensAt={closedStatus.opensAt} /></div>}
                </div>
              )}
              <BillSummary bill={bill} title={design.title('priceDetails', 'Price Details')} />
              {belowMinimum && <p className="text-[12.5px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">{minimumHint}</p>}
              <button
                type="button"
                onClick={proceed}
                disabled={isShopClosed}
                className="flex w-full h-12 cd-btn text-white font-bold text-[15px] items-center justify-center active:scale-[0.98] transition-transform disabled:opacity-50 disabled:cursor-not-allowed"
                style={{ background: accentHex }}
              >
                {isShopClosed ? (closedStatus?.opensAt ? `Closed · Opens at ${closedStatus.opensAt}` : 'Closed right now') : (hasAddress ? t('cart.checkout') : t('cart.addAddress'))}
              </button>
            </div>
          </div>
        )}

        {/* Sticky checkout bar (mobile) */}
        {isAuthenticated && cartItems.length > 0 && (
          <div className="fixed bottom-0 inset-x-0 z-50 bg-white rounded-t-2xl border-t border-slate-200 px-3 pt-2 pb-[max(8px,env(safe-area-inset-bottom))] flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 md:hidden shadow-[0_-6px_20px_rgba(0,0,0,0.07)]">
            {isShopClosed && (
              <p data-testid="cart-closed-hint" className="w-full text-[12px] font-bold text-red-600 bg-red-50 border border-red-200 rounded-lg px-2.5 py-1.5 leading-snug">
                {closedStatus?.message || 'We are closed right now. Orders open again at 6:00 AM.'}
              </p>
            )}
            {!isShopClosed && belowMinimum && <p data-testid="min-order-hint" className="w-full text-[12px] font-semibold text-amber-800 leading-snug">{minimumHint}</p>}
            <div>
              <p className="text-[11px] font-semibold text-slate-500 leading-none">Total Amount</p>
              <p className="text-[20px] font-extrabold text-slate-900 leading-none mt-1">{bill ? formatPrice(bill.total, bill.total % 1 !== 0) : '—'}</p>
            </div>
            <button
              type="button"
              onClick={proceed}
              disabled={isShopClosed}
              data-testid="proceed-checkout"
              className="flex-1 max-w-[240px] h-12 cd-btn text-white font-bold text-[15px] active:scale-95 transition-transform disabled:opacity-50 disabled:cursor-not-allowed"
              style={{ background: accentHex }}
            >
              {isShopClosed ? 'Closed Right Now' : (hasAddress ? `${t('cart.checkout')} →` : t('cart.addAddress'))}
            </button>
          </div>
        )}

      {/* Remove / move to wishlist */}
      {itemToRemove && (
        <div className="fixed inset-0 bg-black/60 z-[1000] flex items-end sm:items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="bg-white rounded-3xl w-full max-w-[380px] p-6 shadow-2xl relative text-center">
            <button type="button" aria-label="Close" onClick={() => setItemToRemove(null)} className="absolute right-4 top-4 text-slate-400 p-1.5 rounded-full hover:bg-slate-100">
              <X size={20} />
            </button>
            <div className="w-20 h-20 rounded-2xl bg-white border border-slate-200 mx-auto p-2 flex items-center justify-center mb-4 overflow-hidden">
              <img src={itemToRemove.image} alt={itemToRemove.name} className="max-w-full max-h-full object-contain" onError={handleImageError} />
            </div>
            <h3 className="text-[18px] font-bold text-slate-900">{t('cart.removeItemTitle')}</h3>
            <p className="text-[13px] text-slate-500 mt-1 mb-5">{t('cart.removeItemHint', { name: itemToRemove.name })}</p>
            <div className="space-y-2.5">
              <button type="button" onClick={() => handleConfirmRemove(true)} className="w-full h-12 rounded-2xl text-white font-bold text-[14px] flex items-center justify-center gap-2 active:scale-[0.98]" style={{ background: accentHex }}>
                <Heart size={16} className="fill-white" /> {t('cart.moveToWishlist')}
              </button>
              <button type="button" onClick={() => handleConfirmRemove(false)} className="w-full h-12 rounded-2xl bg-rose-50 text-rose-600 font-bold text-[14px] border border-rose-100 flex items-center justify-center gap-2 active:scale-[0.98]">
                <Trash2 size={16} /> {t('cart.removeFromCart')}
              </button>
              <button type="button" onClick={() => setItemToRemove(null)} className="w-full h-10 text-slate-500 font-semibold text-[13px]">{t('auto.cancel')}</button>
            </div>
          </div>
        </div>
      )}

      <CartOptionsMenu
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        accentHex={accentHex}
        dynamicLinks={Array.isArray(design.tokens?.cartMenuLinks) ? design.tokens.cartMenuLinks : []}
        onSelect={(key, extra) => {
          if (key === 'wishlist') navigate('/profile/wishlist');
          else if (key === 'merge') setActiveModal('merge');
          else if (key === 'save_later') setActiveModal('save_later');
          else if (key === 'move_all_wishlist') setActiveModal('move_all_wishlist');
          else if (key === 'clear') setActiveModal('clear');
          else if (key === 'coupon') setActiveModal('coupon');
          else if (key === 'price_drop') setActiveModal('price_drop');
          else if (key === 'back_in_stock') setActiveModal('back_in_stock');
          else if (key === 'share') setActiveModal('share');
          else if (key === 'download_pdf') downloadShoppingListPdf(effectiveItems, bill);
          else if (key === 'help') setActiveModal('help');
          else if (key === 'policy') setActiveModal('policy');
          else if (key === 'continue_shopping') navigate(shopNowLink);
          else if (key === 'exit_cart') navigate(shopNowLink);
          else if (key === 'dynamic_link' && extra?.url) {
            if (/^https?:\/\//i.test(extra.url)) window.open(extra.url, '_blank', 'noopener,noreferrer');
            else navigate(extra.url);
          }
        }}
      />

      <MergeCartsModal
        open={activeModal === 'merge'}
        onClose={() => setActiveModal(null)}
        activeTab={activeCartTab}
        activeCount={cartItems.reduce((n, i) => n + (Number(i.qty) || 1), 0)}
        otherTabs={CART_TABS.filter(({ tab }) => tab !== activeCartTab && (tabCounts[tab] || 0) > 0).map(({ tab, label }) => ({ tab, label, count: tabCounts[tab] || 0 }))}
        initialSelected={mergedTabs}
        accentHex={accentHex}
        onConfirmMerge={(selected, allowStd) => {
          setMergedTabs(selected);
          setAllowStandardMerge(allowStd);
          if (selected.length > 0) {
            toast.success(`Merged ${selected.length} cart(s) — pricing recalculated`);
          } else {
            toast.success('Merged carts reverted');
          }
        }}
      />

      <CartBulkConfirmModal
        open={activeModal === 'clear' || activeModal === 'move_all_wishlist'}
        mode={activeModal === 'clear' ? 'clear' : 'move_wishlist'}
        itemCount={effectiveItems.length}
        currentCount={cartItems.length}
        isMerged={mergedTabs.length > 0}
        accentHex={accentHex}
        onClose={() => setActiveModal(null)}
        onConfirm={async (scope) => {
          const isClear = activeModal === 'clear';
          setActiveModal(null);
          const tabsToAct = scope === 'merged' ? [activeCartTab, ...mergedTabs] : [activeCartTab];
          if (!isClear) {
            const targetItems = scope === 'merged' ? effectiveItems : cartItems;
            let moved = 0;
            for (const it of targetItems) {
              try {
                const pid = it.productId || it.id;
                if (pid) {
                  await addToWishlistApi(pid, it.marketplaceTab || activeCartTab);
                  addToWishlistStore?.({ id: pid, name: it.name, price: it.price, image: it.image, brand: it.brand });
                  moved += 1;
                }
              } catch { /* skip */ }
            }
            for (const tKey of tabsToAct) await clearCartForTab(tKey).catch(() => {});
            if (scope === 'merged') setMergedTabs([]);
            toast.success(`Moved ${moved} products to your Wishlist`);
          } else {
            for (const tKey of tabsToAct) await clearCartForTab(tKey).catch(() => {});
            if (scope === 'merged') setMergedTabs([]);
            toast.success('Cart cleared');
          }
          dispatchCartUpdated();
          loadCart();
        }}
      />

      <SaveCartModal
        open={activeModal === 'save_later'}
        onClose={() => setActiveModal(null)}
        isMerged={mergedTabs.length > 0}
        savedCarts={savedCarts}
        accentHex={accentHex}
        onSaveCurrent={() => {
          if (!cartItems.length) { toast.error('Current cart is empty'); return; }
          const entry = {
            id: `sc-${Date.now()}`,
            title: `${CART_TAB_LABELS[activeCartTab] || activeCartTab} Cart`,
            savedAt: Date.now(),
            items: cartItems.map((i) => ({ productId: i.productId || i.id, listingId: i.listingId, name: i.name, price: i.price, image: i.image, qty: i.qty || 1, tab: i.marketplaceTab || activeCartTab })),
          };
          const next = [entry, ...savedCarts];
          setSavedCarts(next);
          localStorage.setItem(SAVED_CARTS_KEY, JSON.stringify(next));
          toast.success('Your cart has been saved successfully. You can restore it anytime from Saved Carts.');
        }}
        onSaveMerged={() => {
          const entry = {
            id: `sc-${Date.now()}`,
            title: `Merged Cart (${[activeCartTab, ...mergedTabs].map((t) => CART_TAB_LABELS[t] || t).join(' + ')})`,
            savedAt: Date.now(),
            items: effectiveItems.map((i) => ({ productId: i.productId || i.id, listingId: i.listingId, name: i.name, price: i.price, image: i.image, qty: i.qty || 1, tab: i.mergedFromTab || i.marketplaceTab || activeCartTab })),
          };
          const next = [entry, ...savedCarts];
          setSavedCarts(next);
          localStorage.setItem(SAVED_CARTS_KEY, JSON.stringify(next));
          toast.success('Your cart has been saved successfully. You can restore it anytime from Saved Carts.');
        }}
        onRestore={async (sc) => {
          let restored = 0;
          for (const it of sc.items) {
            try {
              await addProductToCart({ productId: it.productId, listingId: it.listingId, marketplaceTab: it.tab || activeCartTab, name: it.name, price: it.price }, it.qty || 1);
              restored += 1;
            } catch { /* skip out-of-stock/unavailable */ }
          }
          toast.success(restored ? `Restored ${restored} item(s) after stock & price check` : 'No items could be restored (out of stock)');
          setActiveModal(null);
          loadCart();
        }}
        onDelete={(id) => {
          const next = savedCarts.filter((s) => s.id !== id);
          setSavedCarts(next);
          localStorage.setItem(SAVED_CARTS_KEY, JSON.stringify(next));
          toast.success('Saved cart deleted');
        }}
      />

      <CartCouponModal
        open={activeModal === 'coupon'}
        onClose={() => setActiveModal(null)}
        subtotal={bill?.subtotal || 0}
        appliedCode={appliedCoupon}
        couponMessage={couponMessage}
        accentHex={accentHex}
        onApply={async (code) => {
          const { cart: c } = await fetchCartItems(activeCartTab, code);
          if (c?.couponError) {
            toast.error(c.couponError);
            return;
          }
          const disc = Number(c?.totals?.couponDiscount || 0);
          setAppliedCoupon(code);
          setCouponDiscount(disc);
          setCouponMessage(`${code} applied!`);
          toast.success(`Coupon ${code} applied`);
          setActiveModal(null);
        }}
        onRemove={() => {
          setAppliedCoupon('');
          setCouponDiscount(0);
          setCouponMessage('');
          toast.success('Coupon removed');
        }}
      />

      <AlertsModal
        open={activeModal === 'price_drop' || activeModal === 'back_in_stock'}
        mode={activeModal}
        onClose={() => setActiveModal(null)}
        items={effectiveItems}
        subscribedIds={activeModal === 'price_drop' ? priceDropIds : stockAlertIds}
        accentHex={accentHex}
        onToggleSubscribe={async (item) => {
          const pid = String(item.productId || item.id);
          const isPrice = activeModal === 'price_drop';
          const curr = isPrice ? priceDropIds : stockAlertIds;
          const isSubscribing = !curr.includes(pid);
          const next = isSubscribing ? [...curr, pid] : curr.filter((x) => x !== pid);
          if (isPrice) {
            setPriceDropIds(next);
            localStorage.setItem(PRICE_ALERTS_KEY, JSON.stringify(next));
            if (checkAuth('customer')) {
              try {
                if (isSubscribing) await subscribePriceAlert(pid);
                else await unsubscribePriceAlert(pid);
              } catch { /* keep local fallback if offline */ }
            }
          } else {
            setStockAlertIds(next);
            localStorage.setItem(STOCK_ALERTS_KEY, JSON.stringify(next));
          }
          toast.success(isSubscribing ? 'Alert enabled (In-App, Push & Email)' : 'Alert unsubscribed');
        }}
      />

      <ShareCartModal
        open={activeModal === 'share'}
        onClose={() => setActiveModal(null)}
        accentHex={accentHex}
        shareUrl={(() => {
          try {
            const payload = { token: shareToken, items: effectiveItems.map((i) => ({ id: i.productId || i.id, name: i.name, image: i.image, qty: i.qty || 1, price: i.price, tab: i.mergedFromTab || i.marketplaceTab || activeCartTab })) };
            const encoded = btoa(unescape(encodeURIComponent(JSON.stringify(payload))));
            return `${window.location.origin}/cart?shared=${encodeURIComponent(encoded)}`;
          } catch { return `${window.location.origin}/cart`; }
        })()}
        onCopy={async () => {
          const payload = { token: shareToken, items: effectiveItems.map((i) => ({ id: i.productId || i.id, name: i.name, image: i.image, qty: i.qty || 1, price: i.price, tab: i.mergedFromTab || i.marketplaceTab || activeCartTab })) };
          const encoded = btoa(unescape(encodeURIComponent(JSON.stringify(payload))));
          const url = `${window.location.origin}/cart?shared=${encodeURIComponent(encoded)}`;
          await navigator.clipboard?.writeText(url).catch(() => {});
          toast.success('Shareable cart link copied');
        }}
        onDisableLink={() => {
          setShareToken(`${Date.now().toString(36)}`);
          toast.success('Previous share link reset');
        }}
      />

      <CartHelpModal
        open={activeModal === 'help'}
        onClose={() => setActiveModal(null)}
        cartId={cart?._id || cart?.id || activeCartTab}
        itemCount={effectiveItems.length}
        accentHex={accentHex}
        onContactSupport={(ctx) => {
          setActiveModal(null);
          navigate('/profile/help-center', { state: { cartContext: ctx } });
        }}
      />

      <ReturnPolicyModal
        open={activeModal === 'policy'}
        onClose={() => setActiveModal(null)}
        accentHex={accentHex}
        onViewFull={() => {
          setActiveModal(null);
          navigate('/cancellation-returns');
        }}
      />

      </div>
    </CartDesignProvider>
  );
};

export default Cart;
