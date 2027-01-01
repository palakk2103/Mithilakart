import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { ShoppingCart, ArrowLeft, Heart, Bookmark, CheckCircle2, Trash2, X, MapPin, Clock, Plus, ChevronDown, ReceiptText, MoreVertical, RefreshCw, Share2 } from 'lucide-react';
import { Link, useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { formatPrice } from '../../../shared/utils/priceFormatter';
import { fetchCartItems, updateCartItemQuantity, removeCartItemById, clearCartForTab, addProductToCart, dispatchCartUpdated, TAB_TO_COMMERCE_FLOW } from '../utils/cartUtils';
import { readMerge, writeMerge, readCoupon, writeCoupon } from '../utils/cartLocalState';
import { downloadShoppingListPdf } from '../utils/shoppingListPdf';
import { createCartShare, getSharedCart, revokeCartShare } from '../services/cartApi';
import useVendorStore from '../../../store/useVendorStore';
import { isAuthenticated as checkAuth, getUser } from '../../../shared/api/tokenStorage';
import { useLocation as useLiveLocation } from '../../../shared/context/LocationContext';
import { getDisplayAddress, useHydrateAddresses } from '../../../shared/hooks/useDeliverToAddress';
import toast from 'react-hot-toast';
import useAccountStore from '../../../store/useAccountStore';
import useTabTheme from '../../../shared/hooks/useTabTheme';
import useStockRequests from '../hooks/useStockRequests';
import { getWishlist, addToWishlist as addToWishlistApi, saveForLater as saveForLaterApi, removeSavedForLater as removeSavedForLaterApi, getPriceAlerts, subscribePriceAlert, unsubscribePriceAlert } from '../services/userApi';
import { getStorefrontConfig } from '../services/storefrontApi';
import { extractList, mapWishlistItem } from '../utils/mappers';
import { handleImageError } from '../../../shared/utils/imageUtils';
import { billFromCart, estimateBill } from '../utils/billing';
import BillSummary from '../components/checkout/BillSummary';
import FreeDeliveryBar from '../components/checkout/FreeDeliveryBar';
import CartLine from '../components/checkout/CartLine';
import { useCartDesign, useCartMenu, CartDesignProvider, DesignSection, OrderedSections } from '../components/checkout/cartDesign';
import CartRails from '../components/checkout/CartRails';
import { SavedForLaterRail } from '../components/checkout/SavedForLater';
import { notifySavedChanged } from '../utils/savedForLater';
import SafePayments from '../components/checkout/SafePayments';
import CartBannerCarousel from '../components/checkout/CartBannerCarousel';
import LoginRequiredCard from '../../../shared/components/LoginRequiredCard';
import { usePublicConfig, refreshPublicConfig, useStockAlertText } from '../../../shared/config/publicConfig';
import StockAlertPopup from '../components/common/StockAlertPopup';
import { popupSpot } from '../utils/stock';
import { clearPublicCache } from '../../../shared/api/publicCache';
import OpensInTimer from '../components/vendor/OpensInTimer';
import {
  CART_TAB_LABELS, CartOptionsMenu, MergeCartsModal, CartBulkConfirmModal,
  SaveCartModal, CartCouponModal, AlertsModal, ShareCartModal,
  CartHelpModal, ReturnPolicyModal
} from '../components/checkout/CartOptionsModals';
import PriceTag from '../components/common/PriceTag';
import OfferBadge from '../components/common/OfferBadge';
import PujaCartSection, { PujaTotals } from '../components/purohit/PujaCartSection';
import PageBanners from '../components/vendor/landing/PageBanners';
import usePujaCart from '../../../features/purohit/usePujaCart';
import usePujaBookingStore from '../../../features/purohit/usePujaBookingStore';
import { formatINR } from '../../../features/purohit/selectors';

// Each shopping tab keeps its own cart; the switcher below lets the shopper reach the others.
const CART_TABS = [
  { tab: 'mithilakart', flow: 'mithilakart', label: 'Mithilakart' },
  { tab: 'mithilak', flow: 'mithilak', label: 'Mithilak' },
  { tab: 'quick_shop', flow: 'quickshop', label: 'Quick Shop' },
  { tab: 'groceries_fresh', flow: 'freshgrocery', label: 'Fresh & Groceries' },
];

const tabOfFlow = (flow) => CART_TABS.find((c) => c.flow === flow)?.tab || 'mithilakart';
const flowOfTab = (tab) => CART_TABS.find((c) => c.tab === tab)?.flow || 'mithilakart';

const SAVED_CARTS_KEY = 'mk_saved_carts_v1';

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
  const cartMenu = useCartMenu(); // admin: Cart 3-dots Menu (null = the menu it ships with)
  const accentHex = design.accent;
  const shopNowLink = isMithilakFlow ? '/mithilak' : (isFreshGroceryFlow ? '/fresh-grocery' : (isQuickShopFlow ? '/quick-shop' : '/vendor/home'));

  // The cart on screen ALWAYS follows the selected tab. It must never be inferred from the lines
  // already loaded: that is how a Quick Shop cart used to appear under the Mithilakart header.
  const activeCartTab = tabOfFlow(theme.activeFlow);

  const [isAuthenticated, setIsAuthenticated] = useState(() => checkAuth('customer'));
  const [cartItems, setCartItems] = useState([]);
  const [cart, setCart] = useState(null);
  const [otherCartItemsByTab, setOtherCartItemsByTab] = useState({});
  const [mergedTabs, setMergedTabs] = useState(() => readMerge(activeCartTab).tabs);
  const [allowStandardMerge, setAllowStandardMerge] = useState(() => readMerge(activeCartTab).allowStandard);
  const [storeConfig, setStoreConfig] = useState(null);
  const [appliedCoupon, setAppliedCoupon] = useState(() => readCoupon(activeCartTab));
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeModal, setActiveModal] = useState(null); // 'merge' | 'save_later' | 'move_all_wishlist' | 'clear' | 'coupon' | 'price_drop' | 'back_in_stock' | 'share' | 'help' | 'policy'
  const [savedCarts, setSavedCarts] = useState(() => readJsonStore(SAVED_CARTS_KEY));
  const [priceDropIds, setPriceDropIds] = useState([]);

  // Refs: the cartUpdated listener is registered once, so it must read live values, never a stale render.
  const cartItemsRef = useRef([]);
  const tabRef = useRef(activeCartTab);
  const couponRef = useRef(appliedCoupon);
  const mergedRef = useRef(mergedTabs);
  useEffect(() => {
    cartItemsRef.current = cartItems;
    tabRef.current = activeCartTab;
    couponRef.current = appliedCoupon;
    mergedRef.current = mergedTabs;
  });

  useEffect(() => {
    if (!checkAuth('customer')) return;
    getPriceAlerts()
      .then((res) => {
        const list = (res?.alerts || res?.data?.alerts || []).map((a) => String(a.productId)).filter(Boolean);
        setPriceDropIds(list);
      })
      .catch(() => {});
  }, []);
  const stockRequests = useStockRequests();
  const stockText = useStockAlertText();
  const [alertSpot, setAlertSpot] = useState(null);
  const closeAlert = useCallback(() => setAlertSpot(null), []);
  const [shareState, setShareState] = useState({ loading: false, url: '', token: '', fallback: false });
  const [loaded, setLoaded] = useState(false);
  const [busyLine, setBusyLine] = useState(null);
  const [itemToRemove, setItemToRemove] = useState(null);
  const [localWishlist, setLocalWishlist] = useState([]);
  const [tabCounts, setTabCounts] = useState({});
  const [showBill, setShowBill] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  // Puja bookings belong to the Mithilak cart: listed with its products and checked out together.
  const puja = usePujaCart(activeCartTab === 'mithilak' && isAuthenticated);
  const pujaStored = usePujaBookingStore((st) => st.cart.length);
  const { shopStatus, shoppingListPdf } = usePublicConfig();
  const closedStatus = shopStatus?.[activeCartTab];
  const isShopClosed = closedStatus?.open === false;

  /** Merge is remembered per cart, so a refresh or a trip to the shop keeps it. */
  const applyMerge = (tabs, allowStd = true, forTab = tabRef.current) => {
    writeMerge(forTab, tabs, allowStd);
    if (forTab !== tabRef.current) return;
    mergedRef.current = tabs;
    setMergedTabs(tabs);
    setAllowStandardMerge(allowStd);
  };

  // A shared list arrives either as a short token (?shared=Ab3dE9xYz1Qw) or, from older links, as an encoded list.
  const sharedParam = searchParams.get('shared');
  const [sharedList, setSharedList] = useState(null);
  const [sharedError, setSharedError] = useState('');
  useEffect(() => {
    let cancelled = false;
    setSharedError('');
    if (!sharedParam) { setSharedList(null); return undefined; }
    // The link says which cart it was shared from: open that tab (its theme and its cart) right away.
    const landOn = (tab) => {
      if (CART_TABS.some((c) => c.tab === tab) && tab !== tabRef.current) switchCartTab(flowOfTab(tab));
    };
    landOn(searchParams.get('tab'));
    if (/^[A-Za-z0-9_-]{8,32}$/.test(sharedParam)) {
      getSharedCart(sharedParam)
        .then((data) => {
          if (cancelled) return;
          const items = (data?.items || []).map((i) => ({ ...i, id: i.productId }));
          landOn(data?.sourceTab);
          setSharedList(items.length ? { items, sourceTab: data?.sourceTab || null } : null);
          if (!items.length) setSharedError('This shared list is empty.');
        })
        .catch((e) => { if (!cancelled) { setSharedList(null); setSharedError(e?.message || 'This shared cart link has expired or was turned off.'); } });
    } else {
      try {
        const parsed = JSON.parse(decodeURIComponent(escape(atob(sharedParam))));
        if (Array.isArray(parsed?.items)) landOn(parsed.items[0]?.tab);
        setSharedList(Array.isArray(parsed?.items) ? parsed : null);
        if (!Array.isArray(parsed?.items)) setSharedError('This shared cart link is not valid.');
      } catch { setSharedList(null); setSharedError('This shared cart link is not valid.'); }
    }
    return () => { cancelled = true; };
  }, [sharedParam]);

  const loadTabCounts = async (currentTab, currentItems) => {
    const results = await Promise.all(CART_TABS.map(async ({ tab }) => {
      if (tab === currentTab) return { tab, items: currentItems, failed: false };
      const { items, failed } = await fetchCartItems(tab);
      return { tab, items, failed: Boolean(failed) };
    }));
    // The shopper may have switched tabs while this was loading: drop the stale answer.
    if (currentTab !== tabRef.current) return;
    const counts = {};
    const byTab = {};
    const failedTabs = new Set();
    results.forEach(({ tab, items, failed }) => {
      if (failed) { failedTabs.add(tab); return; }
      counts[tab] = items.reduce((n, i) => n + (Number(i.qty) || 1), 0);
      if (tab !== currentTab) byTab[tab] = items;
    });
    // A request that failed keeps what we knew before; it must not look like an emptied cart.
    setTabCounts((prev) => ({ ...(failedTabs.size ? prev : {}), ...counts }));
    setOtherCartItemsByTab((prev) => ({ ...(failedTabs.size ? prev : {}), ...byTab }));
    // A merged cart that has since been emptied (elsewhere, or by checkout) drops out of the merge.
    const stillMerged = mergedRef.current.filter((t) => failedTabs.has(t) || (byTab[t] || []).length > 0);
    if (stillMerged.length !== mergedRef.current.length) applyMerge(stillMerged, undefined, currentTab);
  };

  const switchCartTab = (flow) => {
    // Everything on screen (items, merge, coupon, counts) is reloaded for the new tab by the effect below.
    useVendorStore.getState().setActiveFlow(flow);
  };

  const loadCartSeq = useRef(0);
  const loadCart = async (attempt = 0) => {
    const seq = ++loadCartSeq.current;
    let retryScheduled = false;
    const expectedTab = tabRef.current;
    // Seed from session cache immediately so returning from Bestsellers/rails never flashes empty.
    if (attempt === 0 && cartItemsRef.current.length === 0) {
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
      const coupon = couponRef.current || undefined;
      const { items, cart: fetched, failed, tab } = await fetchCartItems(expectedTab, coupon);
      // A slower, older response — or one for a tab the shopper has left — must not overwrite a newer one.
      if (seq !== loadCartSeq.current || expectedTab !== tabRef.current) return;
      if (failed) {
        // Busy server / weak network: retry quietly, never show a cart that only looks empty.
        if (attempt < 2) { retryScheduled = true; setTimeout(() => loadCart(attempt + 1), 1200 * (attempt + 1)); return; }
        setLoadFailed(true);
        return;
      }
      setLoadFailed(false);
      if (coupon && fetched?.couponError) {
        // The coupon stopped fitting this cart (items removed, expired…): drop it and say why.
        couponRef.current = '';
        setAppliedCoupon('');
        writeCoupon(expectedTab, '');
        toast.error(fetched.couponError);
      }
      setCartItems(items);
      setCart(fetched);
      try {
        sessionStorage.setItem(`mk_cart_cache_${tab || expectedTab}`, JSON.stringify({ items, cart: fetched, at: Date.now() }));
      } catch { /* ignore */ }
      loadTabCounts(tab || expectedTab, items);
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

  // Selecting another cart: wipe what belongs to the previous one, restore this cart's own merge / coupon.
  useEffect(() => {
    const m = readMerge(activeCartTab);
    mergedRef.current = m.tabs;
    setMergedTabs(m.tabs);
    setAllowStandardMerge(m.allowStandard);
    const code = readCoupon(activeCartTab);
    couponRef.current = code;
    setAppliedCoupon(code);
    setCartItems([]);
    cartItemsRef.current = [];
    setCart(null);
    setOtherCartItemsByTab({});
    setTabCounts({});
    setLoadFailed(false);
    setLoaded(false);
  }, [activeCartTab]);

  useEffect(() => {
    if (!isAuthenticated) { setLoaded(true); return undefined; }
    loadCart();
    loadWishlistItems();
    getStorefrontConfig().then(setStoreConfig).catch(() => {});
    const onCartUpdated = () => loadCart();
    window.addEventListener('cartUpdated', onCartUpdated);
    return () => window.removeEventListener('cartUpdated', onCartUpdated);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, activeCartTab, routerLocation.key]);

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

  // Combined items when other carts are merged. Every merged line stays tied to its own cart (mergedFromTab),
  // so it can be edited and removed there like any other line.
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

  const tabOfItem = (item) => item.mergedFromTab || activeCartTab;
  const lineKey = (item) => `${tabOfItem(item)}:${item.cartId}`;
  // Tapping a line's picture or name opens that product's page.
  const openProduct = (item) => {
    if (item.packageId) {
      // A customised package opens its own page with this line's ticks, so it can be changed there.
      navigate(`/package/${item.packageId}`, { state: { fromCart: { lineId: item.cartId, tab: tabOfItem(item), selectedItemIds: item.selectedItemIds } } });
      return;
    }
    navigate('/product-detail', { state: { productId: item.productId || item.id, listingId: item.listingId, product: item } });
  };

  // The server prices the coupon on the real cart (it came back with the cart request); a merged
  // view is estimated from the combined lines, carrying that same discount.
  const bill = useMemo(() => {
    if (mergedTabs.length > 0) {
      return estimateBill(effectiveItems, storeConfig || {}, Number(cart?.couponDiscount) || 0, activeCartTab, 0);
    }
    return billFromCart(cart, effectiveItems.length);
  }, [mergedTabs.length, effectiveItems, storeConfig, activeCartTab, cart]);
  const couponMessage = appliedCoupon && bill?.couponDiscount > 0 ? `${appliedCoupon} applied — you save ${formatPrice(bill.couponDiscount, bill.couponDiscount % 1 !== 0)}` : '';
  const limitMessage = cart?.limits?.message;
  const user = getUser('customer');
  const hasAddress = deliverTo.source === 'live' || deliverTo.source === 'saved';
  const belowMinimum = bill && bill.minOrderAmount > 0 && bill.subtotal < bill.minOrderAmount;

  const changeQuantity = async (item, delta) => {
    if (busyLine) return;
    setBusyLine(lineKey(item));
    try {
      await updateCartItemQuantity({ ...item, marketplaceTab: tabOfItem(item) }, delta);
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
        await addToWishlistApi(prodId, tabOfItem(target));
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
      await removeCartItemById(target.cartId || target.itemKey || target.productId || target.id, tabOfItem(target));
    } catch (err) {
      toast.error(err?.message || 'Could not remove item');
    }
    await loadCart();
  };

  // "Save for Later": the line leaves this cart and waits in Saved for Later of THIS tab, with its quantity.
  const handleSaveForLater = async () => {
    if (!itemToRemove) return;
    const target = itemToRemove;
    setItemToRemove(null);
    const prodId = target.productId || target.id;
    const tab = tabOfItem(target);
    try {
      if (!prodId) throw new Error('Product ID missing');
      await saveForLaterApi(prodId, tab, Number(target.qty || target.quantity) || 1);
    } catch (err) {
      // Keep the item in the cart: nothing is lost when saving failed.
      toast.error(err?.message || 'Could not save this item for later');
      return;
    }
    try {
      await removeCartItemById(target.cartId || target.itemKey || target.productId || target.id, tab);
    } catch (err) {
      // Not removed from the cart: take the saved copy back so the item is not listed twice.
      await removeSavedForLaterApi(prodId, tab).catch(() => {});
      toast.error(err?.message || 'Could not remove item from the cart');
      notifySavedChanged();
      await loadCart();
      return;
    }
    toast.success('Saved for later');
    notifySavedChanged();
    await loadCart();
  };

  // ── Coupon ────────────────────────────────────────────────────────────────
  const applyCoupon = async (rawCode) => {
    const code = String(rawCode || '').trim().toUpperCase();
    if (!code) { toast.error('Enter a coupon code'); return; }
    const { cart: priced, failed, error } = await fetchCartItems(activeCartTab, code);
    if (failed || !priced) { toast.error(error?.message || 'Could not apply this coupon. Please try again.'); return; }
    if (priced.couponError) { toast.error(priced.couponError); return; }
    const discount = Number(priced.couponDiscount) || 0;
    if (discount <= 0) { toast.error('This coupon does not apply to the items in your cart'); return; }
    couponRef.current = code;
    setAppliedCoupon(code);
    writeCoupon(activeCartTab, code);
    setCart(priced); // priced by the server with the coupon in it
    toast.success(`Coupon ${code} applied — you save ${formatPrice(discount, discount % 1 !== 0)}`);
    setActiveModal(null);
  };

  const removeCoupon = () => {
    couponRef.current = '';
    setAppliedCoupon('');
    writeCoupon(activeCartTab, '');
    toast.success('Coupon removed');
    loadCart();
  };

  // ── Clearing / emptying carts ─────────────────────────────────────────────
  /** Empties these carts on the server and wipes every local trace (counts, chips, cached lines) at once. */
  const clearTabs = async (tabs) => {
    const results = await Promise.allSettled(tabs.map((t) => clearCartForTab(t)));
    const cleared = tabs.filter((_, i) => results[i].status === 'fulfilled');
    const failed = tabs.filter((_, i) => results[i].status === 'rejected');
    cleared.forEach((t) => { try { sessionStorage.removeItem(`mk_cart_cache_${t}`); } catch { /* ignore */ } });
    if (cleared.length) {
      setTabCounts((prev) => ({ ...prev, ...Object.fromEntries(cleared.map((t) => [t, 0])) }));
      setOtherCartItemsByTab((prev) => ({ ...prev, ...Object.fromEntries(cleared.filter((t) => t !== activeCartTab).map((t) => [t, []])) }));
      if (cleared.includes(activeCartTab)) {
        cartItemsRef.current = [];
        setCartItems([]);
        couponRef.current = '';
        setAppliedCoupon('');
        writeCoupon(activeCartTab, '');
      }
    }
    return { cleared, failed };
  };

  /**
   * A merge is a view anchored on the current cart. Once the current cart is emptied or saved the merge is
   * over — the other carts simply go back to being independent (and keep their items).
   */
  const finishClear = async ({ cleared, failed }) => {
    if (cleared.includes(activeCartTab)) applyMerge([]);
    else if (cleared.length) applyMerge(mergedRef.current.filter((t) => !cleared.includes(t)));
    dispatchCartUpdated();
    await loadCart();
    return failed;
  };

  const confirmClear = async (scope) => {
    setActiveModal(null);
    const tabs = scope === 'merged' ? [activeCartTab, ...mergedTabs] : [activeCartTab];
    const result = await clearTabs(tabs);
    const failed = await finishClear(result);
    if (failed.length) toast.error(`Could not clear ${failed.map((t) => CART_TAB_LABELS[t] || t).join(', ')}. Please try again.`);
    else toast.success(scope === 'merged' ? 'Your merged carts were cleared' : 'Cart cleared');
  };

  const confirmMoveAllToWishlist = async (scope) => {
    setActiveModal(null);
    const merged = scope === 'merged';
    const source = merged ? effectiveItems : cartItems;
    const moved = [];
    const notMoved = [];
    for (const it of source) {
      const pid = it.productId || it.id;
      try {
        if (!pid) throw new Error('missing product');
        await addToWishlistApi(pid, tabOfItem(it));
        addToWishlistStore?.({ id: pid, name: it.name, price: it.price, image: it.image, brand: it.brand });
        moved.push(it);
      } catch { notMoved.push(it); }
    }
    if (!notMoved.length) {
      await finishClear(await clearTabs(merged ? [activeCartTab, ...mergedTabs] : [activeCartTab]));
      toast.success(`Moved ${moved.length} product${moved.length === 1 ? '' : 's'} to your Wishlist`);
      return;
    }
    // Never lose a product whose wishlist save failed: only the moved lines leave the cart.
    for (const it of moved) {
      try { await removeCartItemById(it.cartId || it.itemKey || it.productId || it.id, tabOfItem(it)); } catch { /* stays in cart */ }
    }
    dispatchCartUpdated();
    await loadCart();
    toast.error(`Moved ${moved.length}; ${notMoved.length} could not be moved and stay in your cart.`);
  };

  // ── Save for later ────────────────────────────────────────────────────────
  const persistSaved = (list) => {
    setSavedCarts(list);
    try { localStorage.setItem(SAVED_CARTS_KEY, JSON.stringify(list)); } catch { /* ignore */ }
  };
  const signatureOf = (items) => items.map((i) => `${i.tab}|${i.productId}|${i.qty}`).sort().join(',');

  /** Saving moves the cart out of the cart: it is stored, then the live cart is emptied. */
  const saveCartForLater = async (scope) => {
    const merged = scope === 'merged';
    const source = merged ? effectiveItems : cartItems;
    if (!source.length) { toast.error('Current cart is empty'); return; }
    setActiveModal(null); // the shopper lands on the (now empty) cart
    const items = source.map((i) => ({
      productId: i.productId || i.id, listingId: i.listingId, name: i.name, price: i.price, image: i.image,
      qty: i.qty || 1, tab: tabOfItem(i),
    }));
    const sig = signatureOf(items);
    const entry = {
      id: `sc-${Date.now()}`,
      title: merged
        ? `Merged Cart (${[activeCartTab, ...mergedTabs].map((t) => CART_TAB_LABELS[t] || t).join(' + ')})`
        : `${CART_TAB_LABELS[activeCartTab] || activeCartTab} Cart`,
      savedAt: Date.now(),
      baseTab: activeCartTab,
      mergedTabs: merged ? [...mergedTabs] : [],
      items,
    };
    // Saving the same cart twice keeps one entry (the newest), never a pile of identical ones.
    persistSaved([entry, ...savedCarts.filter((s) => signatureOf(s.items || []) !== sig)]);
    const failed = await finishClear(await clearTabs(merged ? [activeCartTab, ...mergedTabs] : [activeCartTab]));
    if (failed.length) toast.error('Cart saved, but some items could not be removed from your cart.');
    else toast.success('Cart saved for later. Your cart is now empty — restore it any time from Saved Carts.');
  };

  const restoreSavedCart = async (sc) => {
    const base = sc.baseTab || sc.items?.[0]?.tab || activeCartTab;
    let restored = 0;
    const left = [];
    for (const it of sc.items || []) {
      const tab = it.tab || base;
      try {
        await addProductToCart(
          { productId: it.productId, listingId: it.listingId, marketplaceTab: tab, name: it.name, price: it.price },
          it.qty || 1,
          TAB_TO_COMMERCE_FLOW[tab],
        );
        restored += 1;
      } catch (err) {
        if (err?.code === 'LOGIN_REQUIRED') return;
        left.push(it);
      }
    }
    // A restored cart leaves Saved Carts; lines that could not come back (out of stock…) stay there.
    persistSaved(left.length ? savedCarts.map((s) => (s.id === sc.id ? { ...s, items: left } : s)) : savedCarts.filter((s) => s.id !== sc.id));
    if (!restored) { toast.error('No items could be restored (out of stock)'); return; }
    const mergeBack = (sc.mergedTabs || []).filter((t) => t !== base);
    if (mergeBack.length) writeMerge(base, mergeBack, true);
    toast.success(left.length ? `Restored ${restored} item(s); ${left.length} are unavailable and stay in Saved Carts` : `Restored ${restored} item(s) after stock & price check`);
    setActiveModal(null);
    if (base !== activeCartTab) { switchCartTab(flowOfTab(base)); return; }
    if (mergeBack.length) applyMerge(mergeBack);
    dispatchCartUpdated();
    loadCart();
  };

  // ── Share ─────────────────────────────────────────────────────────────────
  const legacyShareUrl = () => {
    try {
      const payload = { items: effectiveItems.map((i) => ({ id: i.productId || i.id, name: i.name, image: i.image, qty: i.qty || 1, price: i.price, tab: tabOfItem(i) })) };
      return `${window.location.origin}/cart?shared=${encodeURIComponent(btoa(unescape(encodeURIComponent(JSON.stringify(payload)))))}&tab=${activeCartTab}`;
    } catch { return `${window.location.origin}/cart`; }
  };

  const createShareLink = async () => {
    setShareState({ loading: true, url: '', token: '', fallback: false });
    try {
      const res = await createCartShare([activeCartTab, ...mergedRef.current]);
      setShareState({ loading: false, token: res.token, url: `${window.location.origin}/cart?shared=${res.token}&tab=${activeCartTab}`, fallback: false });
    } catch {
      // Older server without short links: the long link still works.
      setShareState({ loading: false, token: '', url: legacyShareUrl(), fallback: true });
    }
  };
  useEffect(() => {
    if (activeModal === 'share') createShareLink();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeModal]);

  const shareSummary = () => {
    const lines = effectiveItems.slice(0, 10).map((i, n) => `${n + 1}. ${i.name} × ${i.qty || 1} — ${formatPrice(i.price, Number(i.price) % 1 !== 0)}`);
    if (effectiveItems.length > 10) lines.push(`…and ${effectiveItems.length - 10} more`);
    return `🛒 My MithilaKart shopping list (${effectiveItems.length} item${effectiveItems.length === 1 ? '' : 's'})\n${lines.join('\n')}`;
  };
  const shareMessage = (url) => `${shareSummary()}\n\nOpen the list and add it to your cart:\n${url}`;

  const copyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(shareState.url);
      toast.success('Share link copied');
    } catch {
      toast.error('Could not copy. Press and hold the link to copy it.');
    }
  };

  const nativeShare = async () => {
    try {
      await navigator.share({ title: 'My MithilaKart shopping list', text: shareSummary(), url: shareState.url });
    } catch (err) {
      if (err?.name !== 'AbortError') toast.error('Could not open the share sheet');
    }
  };

  const resetShareLink = async () => {
    if (shareState.token) { try { await revokeCartShare(shareState.token); } catch { /* the new link replaces it anyway */ } }
    await createShareLink();
    toast.success(shareState.token ? 'Old link turned off — new link ready' : 'New share link ready');
  };

  const addSharedItem = (si) => {
    const tab = si.tab || activeCartTab;
    return addProductToCart(
      { productId: si.productId || si.id, listingId: si.listingId || undefined, marketplaceTab: tab, name: si.name, price: si.price },
      si.qty || 1,
      TAB_TO_COMMERCE_FLOW[tab],
    ).then(() => tab);
  };

  const downloadList = async () => {
    if (!effectiveItems.length) { toast.error('Add items to your cart to download the shopping list'); return; }
    const id = toast.loading('Preparing your shopping list…');
    try {
      // Which cart the list is from: this tab's cart, or the merged set.
      const cartLabel = mergedTabs.length
        ? `Merged Cart (${[activeCartTab, ...mergedTabs].map((t) => CART_TAB_LABELS[t] || t).join(' + ')})`
        : `${CART_TAB_LABELS[activeCartTab] || activeCartTab} Cart`;
      // Use the admin's settings as they are right now. The copy this screen holds can be a few minutes old
      // (saved in the browser, re-read only now and then), so an admin who just changed the banners would still get the old PDF.
      let settings = shoppingListPdf;
      try {
        clearPublicCache();
        const fresh = await refreshPublicConfig({ force: true });
        if (fresh?.shoppingListPdf) settings = fresh.shoppingListPdf;
      } catch { /* offline: print with the copy we have */ }
      await downloadShoppingListPdf(effectiveItems, bill, { settings, tab: activeCartTab, cartLabel });
      toast.success('Shopping list downloaded (Mithilakart_Shopping_List.pdf)', { id });
    } catch (err) {
      console.error('Shopping list PDF failed', err);
      toast.error('Could not create the PDF. Please try again.', { id });
    }
  };

  // Continue Shopping opens the category browser of the SAME tab, so what you add lands in the cart you are on.
  // Exit Cart is the one that goes back to the tab's home.
  const continueShoppingLink = `/categories?flow=${theme.activeFlow}`;

  const eta = (() => {
    const mins = cartItems.map((i) => Number(i.deliveryPromiseMinutes)).filter(Boolean);
    return mins.length ? `ETA in ${Math.min(...mins)}–${Math.max(...mins) + 15} min` : null;
  })();

  const minimumHint = belowMinimum
    ? `Minimum order value is ${formatPrice(bill.minOrderAmount)}. Add ${formatPrice(bill.minOrderAmount - bill.subtotal)} more to check out.`
    : '';

  const hasPuja = puja.count > 0;
  const hasProducts = cartItems.length > 0;
  const pujaOnly = hasPuja && !hasProducts;
  // Shop hours, minimum order and delivery address are rules for products; puja alone is not held by them.
  const closedForCheckout = isShopClosed && !pujaOnly;
  const countInCart = (tab) => (tabCounts[tab] || 0) + (tab === 'mithilak' ? pujaStored : 0);

  const proceed = () => {
    if (hasPuja && puja.blocked) {
      toast.error(puja.ready ? 'Fix the highlighted puja booking first' : 'Checking puja availability — please try again in a moment');
      return;
    }
    if (pujaOnly) { navigate('/vendor/checkout'); return; }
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

  const tabSwitcher = isAuthenticated && loaded && CART_TABS.some(({ tab, flow }) => flow !== theme.activeFlow && countInCart(tab) > 0) ? (
    <nav aria-label="Your carts" className="cd-card !py-3 !px-3.5 flex flex-col gap-2.5 border border-slate-200/80 shadow-xs">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="w-6 h-6 rounded-full flex items-center justify-center text-white shadow-xs" style={{ background: accentHex }}>
            <ShoppingCart size={12} />
          </span>
          <p className="text-[13px] font-extrabold tracking-tight cd-heading">
            {effectiveItems.length === 0 && !hasPuja ? 'You have items in other carts' : 'Your other carts'}
          </p>
        </div>
        {mergedTabs.length > 0 && (
          <button
            type="button"
            onClick={() => { applyMerge([]); toast.success('Merged carts reverted'); }}
            className="text-[11px] font-extrabold text-rose-600 bg-rose-50 border border-rose-200 px-2.5 py-1 rounded-full flex items-center gap-1 active:scale-95"
          >
            <RefreshCw size={11} /> Revert Merge ({mergedTabs.length})
          </button>
        )}
      </div>
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5">
        {CART_TABS.filter(({ tab, flow }) => flow !== theme.activeFlow && countInCart(tab) > 0).map(({ tab, flow, label }) => {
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
              <span className="min-w-[20px] h-[20px] px-1 rounded-full text-white text-[11px] font-extrabold flex items-center justify-center" style={{ background: accentHex }}>{countInCart(tab)}</span>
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

    address: pujaOnly ? null : (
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
      <>
      {!pujaOnly && (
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
              <div key={lineKey(item)} className="cd-row">
                <CartLine
                  item={item}
                  editable
                  busy={busyLine === lineKey(item)}
                  limitMessage={limitMessage}
                  onIncrease={() => changeQuantity(item, 1)}
                  onDecrease={() => changeQuantity(item, -1)}
                  onRemove={() => setItemToRemove(item)}
                  onOpen={openProduct}
                />
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between gap-3 pt-2 mt-1 border-t border-slate-100">
            <Link to={continueShoppingLink} data-testid="continue-shopping-link" className="text-[14px] font-bold cd-heading min-h-[36px] flex items-center underline-offset-2 hover:underline">Continue Shopping</Link>
            <Link
              to={continueShoppingLink}
              data-testid="add-more-items"
              className="inline-flex items-center gap-1.5 px-4 h-10 cd-btn text-white text-[13.5px] font-bold active:scale-95 transition-transform"
              style={{ background: accentHex }}
            >
              <Plus size={15} /> Add More Items
            </Link>
          </div>
        </section>
      </DesignSection>
      )}
      {hasPuja && (
        <DesignSection id="items">
          <PageBanners page="puja_cart" flow="mithilak" className="mb-2" />
          <PujaCartSection puja={puja} accentHex={accentHex} />
        </DesignSection>
      )}
      </>
    ),

    freeDelivery: pujaOnly ? null : <DesignSection id="freeDelivery" plain><FreeDeliveryBar bill={bill} /></DesignSection>,

    // One tappable row on phones; the full bill sits in the right column on desktop.
    priceDetails: pujaOnly ? (
      <DesignSection id="priceDetails" className="md:hidden"><PujaTotals puja={puja} /></DesignSection>
    ) : (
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
        {hasPuja && <div className="mt-2"><PujaTotals puja={puja} bill={bill} /></div>}
      </DesignSection>
    ),

    rails: (
      <DesignSection id="rails" plain>
        <CartRails
          marketplaceTab={activeCartTab}
          cartProductIds={cartItems.map((i) => String(i.productId || i.id))}
          accentHex={accentHex}
          injectAfter={{ key: 'wishlist', node: <SavedForLaterRail tab={activeCartTab} accentHex={accentHex} /> }}
        />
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
          {cartMenu?.enabled === false ? <span className="w-10 h-10" aria-hidden /> : (
          <button
            type="button"
            aria-label="Cart Options"
            data-testid="cart-options-btn"
            onClick={() => setMenuOpen(true)}
            className="w-10 h-10 rounded-full flex items-center justify-center bg-white/15 hover:bg-white/25 active:scale-95 transition-transform"
          >
            <MoreVertical size={24} strokeWidth={3.4} />
          </button>
          )}
        </header>

        {sharedError && !sharedList && (
          <div className="mx-3 mt-3 p-3.5 rounded-2xl bg-amber-50 border border-amber-200 flex items-start justify-between gap-2" role="alert" data-testid="shared-error">
            <p className="text-[13px] font-semibold text-amber-900">{sharedError}</p>
            <button type="button" aria-label="Dismiss" onClick={() => { searchParams.delete('shared'); setSearchParams(searchParams, { replace: true }); }} className="p-1 rounded-full text-amber-700"><X size={16} /></button>
          </div>
        )}
        {sharedList && (
          <div data-testid="shared-list" className="mx-3 mt-3 p-4 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-[15px] font-extrabold text-slate-900">Shared Shopping List ({sharedList.items.length} items)</h2>
                <p className="text-[12px] font-bold" style={{ color: accentHex }} data-testid="shared-from">
                  Shared from {CART_TAB_LABELS[sharedList.sourceTab || sharedList.items[0]?.tab || activeCartTab] || 'Mithilakart'} · add to your {CART_TAB_LABELS[sharedList.sourceTab || sharedList.items[0]?.tab || activeCartTab] || ''} cart
                </p>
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
                        const tab = await addSharedItem(si);
                        toast.success(`Added ${si.name} to your ${CART_TAB_LABELS[tab] || ''} cart`);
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
                const addedTabs = [];
                for (const si of sharedList.items) {
                  try {
                    addedTabs.push(await addSharedItem(si));
                    added += 1;
                  } catch (err) {
                    if (err?.code === 'LOGIN_REQUIRED') return;
                    /* skip out-of-stock/unavailable */
                  }
                }
                if (added > 0) {
                  toast.success(`Added ${added} item${added === 1 ? '' : 's'} to your cart`);
                  // Items go to the cart of the tab they sell in; open that one if this tab got none of them.
                  if (!addedTabs.includes(activeCartTab)) switchCartTab(flowOfTab(addedTabs[0]));
                  else loadCart();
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

        {!isAuthenticated && activeCartTab === 'mithilak' && pujaStored > 0 ? (
          <LoginRequiredCard message="Please login to book your puja" title="Login to book your puja" subtitle="Your puja selection is saved on this phone. Log in to check out." icon={ShoppingCart} />
        ) : !isAuthenticated ? (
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
        ) : cartItems.length === 0 && !hasPuja ? (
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
              {closedForCheckout && (
                <div className="rounded-xl bg-[#151833] text-white p-3.5 text-center border border-amber-400/30 shadow-sm">
                  <p className="text-[13px] font-extrabold text-amber-300">Closed for the day!</p>
                  <p className="text-[11.5px] text-slate-200 mt-0.5">{closedStatus?.message || 'Orders open again at 6:00 AM.'}</p>
                  {closedStatus?.opensAt && <div className="mt-2 flex justify-center"><OpensInTimer opensAt={closedStatus.opensAt} /></div>}
                </div>
              )}
              {!pujaOnly && <BillSummary bill={bill} title={design.title('priceDetails', 'Price Details')} />}
              {hasPuja && <PujaTotals puja={puja} bill={pujaOnly ? null : bill} />}
              {belowMinimum && !pujaOnly && <p className="text-[12.5px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">{minimumHint}</p>}
              <button
                type="button"
                onClick={proceed}
                disabled={closedForCheckout}
                className="flex w-full h-12 cd-btn text-white font-bold text-[15px] items-center justify-center active:scale-[0.98] transition-transform disabled:opacity-50 disabled:cursor-not-allowed"
                style={{ background: accentHex }}
              >
                {closedForCheckout ? (closedStatus?.opensAt ? `Closed · Opens at ${closedStatus.opensAt}` : 'Closed right now') : (hasAddress || pujaOnly ? t('cart.checkout') : t('cart.addAddress'))}
              </button>
            </div>
          </div>
        )}

        {/* Sticky checkout bar (mobile) */}
        {isAuthenticated && (hasProducts || hasPuja) && (
          <div className="fixed bottom-0 inset-x-0 z-50 bg-white rounded-t-2xl border-t border-slate-200 px-3 pt-2 pb-[max(8px,var(--safe-bottom))] flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 md:hidden shadow-[0_-6px_20px_rgba(0,0,0,0.07)]">
            {closedForCheckout && (
              <p data-testid="cart-closed-hint" className="w-full text-[12px] font-bold text-red-600 bg-red-50 border border-red-200 rounded-lg px-2.5 py-1.5 leading-snug">
                {closedStatus?.message || 'We are closed right now. Orders open again at 6:00 AM.'}
              </p>
            )}
            {!isShopClosed && belowMinimum && !pujaOnly && <p data-testid="min-order-hint" className="w-full text-[12px] font-semibold text-amber-800 leading-snug">{minimumHint}</p>}
            <div>
              <p className="text-[11px] font-semibold text-slate-500 leading-none">{pujaOnly ? 'Pay on puja day' : 'Total Amount'}</p>
              <p className="text-[20px] font-extrabold text-slate-900 leading-none mt-1">{pujaOnly ? formatINR(puja.total) : (bill ? formatPrice(bill.total, bill.total % 1 !== 0) : '—')}</p>
              {hasPuja && !pujaOnly && <p className="text-[10.5px] font-bold text-slate-500 leading-none mt-1">+ {formatINR(puja.total)} on puja day</p>}
            </div>
            <button
              type="button"
              onClick={proceed}
              disabled={closedForCheckout}
              data-testid="proceed-checkout"
              className="flex-1 max-w-[240px] h-12 cd-btn text-white font-bold text-[15px] active:scale-95 transition-transform disabled:opacity-50 disabled:cursor-not-allowed"
              style={{ background: accentHex }}
            >
              {closedForCheckout ? 'Closed Right Now' : (hasAddress || pujaOnly ? `${t('cart.checkout')} →` : t('cart.addAddress'))}
            </button>
          </div>
        )}

      {/* Remove from cart: Move to Wishlist | Save for Later | Remove from Cart */}
      {itemToRemove && (
        <div className="fixed inset-0 bg-black/60 z-[1000] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={t('cart.removeItemTitle')} data-testid="remove-item-popup" onClick={() => setItemToRemove(null)}>
          <div className="bg-white rounded-3xl w-full max-w-[400px] shadow-2xl relative" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-5 pt-5 pb-3 border-b border-slate-200">
              <h3 className="text-[20px] font-extrabold text-slate-900">{t('cart.removeItemTitle')}</h3>
              <button type="button" aria-label="Close" data-testid="remove-popup-close" onClick={() => setItemToRemove(null)} className="w-9 h-9 -mr-1 rounded-full flex items-center justify-center text-slate-500 hover:bg-slate-100 active:scale-95">
                <X size={24} />
              </button>
            </div>
            <div className="px-5 pt-4 pb-5">
              <div className="flex gap-4 items-start pb-4 border-b border-slate-200">
                <div className="relative w-[104px] h-[104px] rounded-2xl bg-white border border-slate-200 flex-shrink-0 p-1.5 flex items-center justify-center overflow-hidden">
                  <OfferBadge price={itemToRemove.price} mrp={itemToRemove.oldPrice} className="absolute top-0 left-0 z-10 text-[8.5px] px-1 py-[2px]" />
                  <img src={itemToRemove.image} alt={itemToRemove.name} className="max-w-full max-h-full object-contain" onError={handleImageError} />
                </div>
                <div className="min-w-0 flex-1">
                  <h4 className="text-[16px] font-extrabold text-slate-900 leading-snug line-clamp-3" data-testid="remove-popup-name">{itemToRemove.name}</h4>
                  <div className="flex items-center gap-2 flex-wrap mt-1.5">
                    <PriceTag price={itemToRemove.price} mrp={itemToRemove.oldPrice} size="lg" />
                    {Number(itemToRemove.stock) > 0 && <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 text-emerald-700 px-2.5 py-1 text-[12.5px] font-bold"><CheckCircle2 size={14} className="fill-emerald-600 text-white" />In Stock</span>}
                  </div>
                  <span className="inline-block mt-2 rounded-full bg-slate-100 text-slate-600 px-2.5 py-1 text-[12px] font-bold">Qty: {Number(itemToRemove.qty || itemToRemove.quantity) || 1}</span>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5 pt-4">
                <button type="button" data-testid="remove-popup-wishlist" onClick={() => handleConfirmRemove(true)} className="h-12 rounded-2xl text-white font-bold text-[14px] flex items-center justify-center gap-1.5 active:scale-[0.98]" style={{ background: accentHex }}>
                  <Heart size={18} /> {t('cart.moveToWishlist')}
                </button>
                <button type="button" data-testid="remove-popup-save-later" onClick={handleSaveForLater} className="h-12 rounded-2xl font-bold text-[14px] border-2 flex items-center justify-center gap-1.5 active:scale-[0.98]" style={{ color: accentHex, borderColor: accentHex, background: `${accentHex}12` }}>
                  <Bookmark size={18} /> {t('cart.saveForLater', 'Save for Later')}
                </button>
              </div>
              <button type="button" data-testid="remove-popup-remove" onClick={() => handleConfirmRemove(false)} className="w-full h-12 mt-2.5 rounded-2xl bg-rose-100 text-rose-600 font-bold text-[15px] border border-rose-200 flex items-center justify-center gap-2 active:scale-[0.98]">
                <Trash2 size={18} /> {t('cart.removeFromCart')}
              </button>
              <button type="button" data-testid="remove-popup-cancel" onClick={() => setItemToRemove(null)} className="w-full h-10 mt-1.5 text-blue-600 font-bold text-[15px]">{t('auto.cancel')}</button>
            </div>
          </div>
        </div>
      )}

      <CartOptionsMenu
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        accentHex={accentHex}
        menu={cartMenu || undefined}
        dynamicLinks={Array.isArray(design.tokens?.cartMenuLinks) ? design.tokens.cartMenuLinks : []}
        disabledKeys={effectiveItems.length ? {} : { share: 'Add items to your cart to share it', download_pdf: 'Add items to your cart to download it' }}
        onSelect={(key, extra) => {
          if (key === 'wishlist') {
            // Scroll down to the My Wishlist section on this page; only "View All" there opens the wishlist page.
            // No section (empty wishlist / still loading) -> fall back to the wishlist page.
            const section = document.querySelector('[data-rail="wishlist"]');
            if (section) section.scrollIntoView({ behavior: 'smooth', block: 'center' });
            else navigate('/profile/wishlist', { state: { from: 'cart' } });
          }
          else if (key === 'saved_items') {
            // Slide down to this cart's Saved for Later section; with nothing saved here, open the Saved for Later page.
            const section = document.querySelector('[data-rail="saved_later"]');
            if (section) section.scrollIntoView({ behavior: 'smooth', block: 'center' });
            else navigate('/profile/saved-for-later', { state: { tab: activeCartTab, from: 'cart' } });
          }
          else if (key === 'merge') {
            if (!cartItems.length) toast.error('Add items to this cart first, or open the cart you want to merge into.');
            else setActiveModal('merge');
          }
          else if (key === 'save_later') setActiveModal('save_later');
          else if (key === 'move_all_wishlist') setActiveModal('move_all_wishlist');
          else if (key === 'clear') setActiveModal('clear');
          else if (key === 'coupon') setActiveModal('coupon');
          else if (key === 'price_drop') setActiveModal('price_drop');
          else if (key === 'back_in_stock') setActiveModal('back_in_stock');
          else if (key === 'share') { if (effectiveItems.length) setActiveModal('share'); else toast.error('Your cart is empty — add items to share it.'); }
          else if (key === 'download_pdf') downloadList();
          else if (key === 'help') setActiveModal('help');
          else if (key === 'policy') setActiveModal('policy');
          else if (key === 'continue_shopping') navigate(continueShoppingLink);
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
          applyMerge(selected, allowStd);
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
        onConfirm={(scope) => (activeModal === 'clear' ? confirmClear(scope) : confirmMoveAllToWishlist(scope))}
      />

      <SaveCartModal
        open={activeModal === 'save_later'}
        onClose={() => setActiveModal(null)}
        isMerged={mergedTabs.length > 0}
        savedCarts={savedCarts}
        accentHex={accentHex}
        onSaveCurrent={() => saveCartForLater('current')}
        onSaveMerged={() => saveCartForLater('merged')}
        onRestore={restoreSavedCart}
        onDelete={(id) => {
          persistSaved(savedCarts.filter((s) => s.id !== id));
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
        onApply={applyCoupon}
        onRemove={removeCoupon}
      />

      <StockAlertPopup spot={alertSpot} message={stockText.message} colour={accentHex} onClose={closeAlert} />

      <AlertsModal
        open={activeModal === 'price_drop' || activeModal === 'back_in_stock'}
        mode={activeModal}
        onClose={() => setActiveModal(null)}
        items={effectiveItems}
        subscribedIds={activeModal === 'price_drop' ? priceDropIds : stockRequests.requestedIds}
        accentHex={accentHex}
        onToggleSubscribe={async (item, button) => {
          const pid = String(item.productId || item.id);
          if (activeModal !== 'price_drop') {
            setAlertSpot(null);
            try {
              if (await stockRequests.toggle(pid)) setAlertSpot(popupSpot(button));
            } catch (err) {
              toast.error(err?.message || 'Could not save your request');
            }
            return;
          }
          const isSubscribing = !priceDropIds.includes(pid);
          try {
            if (isSubscribing) await subscribePriceAlert(pid, item.marketplaceTab || activeCartTab);
            else await unsubscribePriceAlert(pid);
          } catch (err) {
            toast.error(err?.message || 'Could not save your alert');
            return;
          }
          setPriceDropIds((ids) => (isSubscribing ? [...ids, pid] : ids.filter((x) => x !== pid)));
          toast.success(isSubscribing ? 'We will notify you when the price drops' : 'Alert unsubscribed');
        }}
      />

      <ShareCartModal
        open={activeModal === 'share'}
        onClose={() => setActiveModal(null)}
        accentHex={accentHex}
        loading={shareState.loading}
        shareUrl={shareState.url}
        shareText={shareState.url ? shareMessage(shareState.url) : ''}
        itemCount={effectiveItems.length}
        onCopy={copyShareLink}
        onNativeShare={nativeShare}
        onDisableLink={resetShareLink}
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
