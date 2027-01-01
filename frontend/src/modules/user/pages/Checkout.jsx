import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useLocation, useNavigate, useSearchParams, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ArrowLeft, ArrowRight, ChevronRight, ShieldCheck, Truck, Loader2, MapPin, Clock,
  CreditCard, Landmark, Banknote, Tag, Lock, Smartphone, Home, ShoppingCart, Percent, FileText, Gift, Heart, Trash2, X,
} from 'lucide-react';
import { formatPrice } from '../../../shared/utils/priceFormatter';
import useAccountStore from '../../../store/useAccountStore';
import { createOrder, quoteOrder, initiatePayment, verifyPayment } from '../services/ordersApi';
import { checkShippingServiceability } from '../services/shippingApi';
import { getAddresses, createAddress, getProfile, addToWishlist as addToWishlistApi } from '../services/userApi';
import { handleImageError } from '../../../shared/utils/imageUtils';
import { useLocation as useLiveLocation } from '../../../shared/context/LocationContext';
import {
  fetchCartItems, getCommerceFlow, getMarketplaceTab, clearCart, dispatchCartUpdated,
  updateCartItemQuantity, removeCartItemById,
} from '../utils/cartUtils';
import { readCoupon, writeCoupon } from '../utils/cartLocalState';
import { getStorefrontConfig } from '../services/storefrontApi';
import { usePublicConfig } from '../../../shared/config/publicConfig';
import { openRazorpayCheckout } from '../../../shared/services/razorpay';
import { toast } from 'react-hot-toast';
import { isAuthenticated } from '../../../shared/api/tokenStorage';
import useTabTheme from '../../../shared/hooks/useTabTheme';
import { billFromCart, estimateBill } from '../utils/billing';
import BillSummary from '../components/checkout/BillSummary';
import FreeDeliveryBar from '../components/checkout/FreeDeliveryBar';
import CartLine from '../components/checkout/CartLine';
import OrderCredits from '../components/checkout/OrderCredits';
import { requestLogin } from '../../../shared/utils/loginRequired';
import SafePayments from '../components/checkout/SafePayments';
import { useCartDesign, CartDesignProvider, DesignSection, OrderedSections } from '../components/checkout/cartDesign';
import CheckoutStepper from '../components/checkout/CheckoutStepper';
import LoginRequiredCard from '../../../shared/components/LoginRequiredCard';
import {
  Sheet, TipSheet, ActionCards, CouponOffers, AppliedStrip, PolicyBox, TrustBlock, CashbackBanner, BestOffer,
} from '../components/checkout/CheckoutExtras';
import PageBanners from '../components/vendor/landing/PageBanners';
import PujaCartSection, { PujaTotals } from '../components/purohit/PujaCartSection';
import usePujaCart from '../../../features/purohit/usePujaCart';
import usePujaBookingStore from '../../../features/purohit/usePujaBookingStore';
import { formatINR } from '../../../features/purohit/selectors';
import { PUJA_BOOKINGS_PATH, bookingPath } from '../../../features/purohit/navigation';

// Items from these tabs ship by courier whatever tab the page is themed for.
const TAB_TO_COMMERCE_FLOW = {
  mithilakart: 'standard',
  mithilak: 'mithilak',
  quick_shop: 'quick_shop',
  groceries_fresh: 'fresh_grocery',
};

const titleCase = (v) => String(v).toLowerCase().replace(/^./, (c) => c.toUpperCase());

const PaymentLogo = ({ id, tile }) => {
  if (id === 'PHONEPE') return (
    <span className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 bg-[#5F259F] text-white shadow-xs">
      <svg viewBox="0 0 24 24" className="w-6 h-6 fill-current"><path d="M12 2a10 10 0 100 20 10 10 0 000-20zm3.4 13.8h-1.8V18h-2.1v-2.2H8.2v-1.7l3.2-6.6h2.2v6.6h1.8v1.7zm-3.9-1.7V10l-1.9 4.1h1.9z"/></svg>
    </span>
  );
  if (id === 'GPAY') return (
    <span className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 bg-white border border-slate-200 shadow-xs">
      <svg viewBox="0 0 24 24" className="w-6 h-6"><path fill="#4285F4" d="M21.8 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.5c-.2 1.2-.9 2.3-2 3v2.5h3.2c1.9-1.7 3.1-4.3 3.1-7.3z"/><path fill="#34A853" d="M12 22c2.7 0 5-.9 6.7-2.4l-3.2-2.5c-.9.6-2.1 1-3.5 1-2.7 0-4.9-1.8-5.7-4.2H3v2.6C4.7 19.8 8.1 22 12 22z"/><path fill="#FBBC05" d="M6.3 13.9c-.2-.6-.3-1.2-.3-1.9s.1-1.3.3-1.9V7.5H3C2.3 8.9 2 10.4 2 12s.3 3.1 1 4.5l3.3-2.6z"/><path fill="#EA4335" d="M12 5.9c1.5 0 2.8.5 3.9 1.5l2.9-2.9C17 2.9 14.7 2 12 2 8.1 2 4.7 4.2 3 7.5l3.3 2.6C7.1 7.7 9.3 5.9 12 5.9z"/></svg>
    </span>
  );
  if (id === 'PAYTM') return (
    <span className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 bg-[#002970] text-white shadow-xs font-black text-[10px] tracking-tight">
      Pay<span className="text-[#00BAF2]">tm</span>
    </span>
  );
  if (id === 'GIFTCARD') return (
    <span className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 bg-amber-500 text-white shadow-xs"><Gift size={21} /></span>
  );
  if (id === 'UPI') return (
    <span className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 bg-indigo-600 text-white shadow-xs"><Smartphone size={21} /></span>
  );
  if (id === 'CARD') return (
    <span className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 bg-blue-600 text-white shadow-xs"><CreditCard size={21} /></span>
  );
  return (
    <span className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 text-white shadow-xs" style={{ background: tile }}><Banknote size={21} /></span>
  );
};


const PAYMENT_METHOD_MAP = { UPI: 'upi', PHONEPE: 'upi', GPAY: 'upi', PAYTM: 'upi', CARD: 'card', COD: 'cod', WALLET: 'wallet' };

const Checkout = () => {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const [loggedIn] = useState(() => isAuthenticated('customer'));
  // 1: Address (done), 2: Summary, 3: Payment. The step lives in the URL (?step=payment): a refresh stays on the
  // payment page, and the phone's Back button returns to the summary instead of leaving checkout.
  const [searchParams, setSearchParams] = useSearchParams();
  const currentStep = searchParams.get('step') === 'payment' ? 3 : 2;
  const setStepInUrl = (step, replace = false) => setSearchParams(step === 3 ? { step: 'payment' } : {}, { replace, state: location.state });
  const [selectedPayment, setSelectedPayment] = useState('UPI');
  const [processing, setProcessing] = useState(false);
  const [couponCode, setCouponCode] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState(() => (location.state?.product ? '' : readCoupon(getMarketplaceTab())));
  const [couponMessage, setCouponMessage] = useState('');
  const [tip, setTip] = useState(0);
  const [quote, setQuote] = useState(null);
  const [giftCode, setGiftCode] = useState('');
  const [useWallet, setUseWallet] = useState(false);
  const [quoting, setQuoting] = useState(false);
  const [sheet, setSheet] = useState(null); // 'tip' | 'offers' | 'cashback'
  const { addOrder, savedAddresses, selectedAddressId, setSelectedAddress } = useAccountStore();
  const { location: liveLocation } = useLiveLocation();
  const [savingLiveAddress, setSavingLiveAddress] = useState(false);

  const theme = useTabTheme();
  const isQuickShopFlow = theme.activeFlow === 'quickshop';
  const isFreshGroceryFlow = theme.activeFlow === 'freshgrocery';
  const isMithilakFlow = theme.activeFlow === 'mithilak';
  const designSummary = useCartDesign('summary');
  const designPayment = useCartDesign('payment');
  const design = currentStep === 3 ? designPayment : designSummary;
  const accentHex = designSummary.accent;
  const shopNowLink = isMithilakFlow ? '/mithilak' : isFreshGroceryFlow ? '/fresh-grocery' : (isQuickShopFlow ? '/quick-shop' : '/vendor/home');
  const isEcommerceFlow = !isQuickShopFlow && !isFreshGroceryFlow;

  const buyNowItem = location.state?.product || null;
  const [checkoutItems, setCheckoutItems] = useState([]);
  const [cart, setCart] = useState(null);
  const [cartTab, setCartTab] = useState(null);
  const [config, setConfig] = useState(null);
  const [loading, setLoading] = useState(true);
  const { shopStatus } = usePublicConfig();
  const resolvedShopTab = (!buyNowItem && cartTab)
    || checkoutItems.find((it) => it.marketplaceTab)?.marketplaceTab
    || (isMithilakFlow ? 'mithilak' : isQuickShopFlow ? 'quick_shop' : isFreshGroceryFlow ? 'groceries_fresh' : getMarketplaceTab());
  const closedStatus = shopStatus?.[resolvedShopTab];
  const isShopClosed = closedStatus?.open === false;
  const [busyLine, setBusyLine] = useState(null);
  const [itemToRemove, setItemToRemove] = useState(null);
  const [defaultAddress, setDefaultAddress] = useState(null);
  const [courierServiceable, setCourierServiceable] = useState(null);
  const [checkingServiceability, setCheckingServiceability] = useState(false);
  const [cartFailed, setCartFailed] = useState(false);

  // Puja bookings in the Mithilak cart are checked out with its products (never with "Buy Now").
  const puja = usePujaCart(!buyNowItem && loggedIn && (cartTab || getMarketplaceTab()) === 'mithilak');
  const hasPuja = puja.count > 0;
  const hasProducts = checkoutItems.length > 0;
  const pujaOnly = !loading && hasPuja && !hasProducts;
  const bookCart = usePujaBookingStore((st) => st.bookCart);
  const keepBookings = usePujaBookingStore((st) => st.keepBookings);
  const releaseBookings = usePujaBookingStore((st) => st.releaseBookings);

  // Server-priced bill for a cart; estimated with the same admin rules for Buy Now.
  const bill = useMemo(() => {
    if (quote) return billFromCart(quote, checkoutItems.length);
    if (buyNowItem) {
      const tab = checkoutItems.find((it) => it.marketplaceTab)?.marketplaceTab
        || (isQuickShopFlow ? 'quick_shop' : isFreshGroceryFlow ? 'groceries_fresh' : null);
      return estimateBill(checkoutItems, config || {}, 0, tab, tip);
    }
    return billFromCart(cart, checkoutItems.length);
  }, [quote, buyNowItem, checkoutItems, config, cart, tip, isQuickShopFlow, isFreshGroceryFlow]);

  const loadCart = useCallback(async (coupon, tipAmount = tip) => {
    const { items, cart: fetched, failed } = await fetchCartItems(undefined, coupon || undefined, tipAmount);
    setCartFailed(Boolean(failed));
    setCheckoutItems(items);
    setCart(fetched);
    setCartTab(fetched?.marketplaceTab || null);
    // The coupon stopped fitting this cart (items removed, expired…): drop it and say why.
    if (coupon && fetched?.couponError) {
      setAppliedCoupon('');
      setCouponMessage('');
      writeCoupon(getMarketplaceTab(), '');
      toast.error(fetched.couponError);
    }
    return fetched;
  }, [tip]);

  useEffect(() => {
    if (!loggedIn) { setLoading(false); return undefined; }
    let cancelled = false;
    (async () => {
      try {
        const cfg = await getStorefrontConfig().catch(() => null);
        if (!cancelled) setConfig(cfg);
        if (buyNowItem) {
          if (!cancelled) setCheckoutItems([buyNowItem]);
        } else if (!cancelled) {
          await loadCart(appliedCoupon);
        }
      } catch {
        if (!cancelled) setCheckoutItems([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
    // Re-price only when the coupon changes; the first load happens once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loggedIn, buyNowItem, appliedCoupon, tip]);

  useEffect(() => {
    let cancelled = false;
    const loadAddresses = async () => {
      const storePreferred = savedAddresses.find((item) => String(item.id || item._id) === String(selectedAddressId))
        || savedAddresses.find((item) => item.isDefault)
        || savedAddresses[0];
      if (storePreferred) {
        if (!cancelled) setDefaultAddress(storePreferred);
        return;
      }
      try {
        const addresses = await getAddresses();
        const list = Array.isArray(addresses) ? addresses
          : Array.isArray(addresses?.items) ? addresses.items
            : Array.isArray(addresses?.data) ? addresses.data : [];
        const preferred = list.find((item) => String(item.id || item._id) === String(selectedAddressId))
          || list.find((item) => item.isDefault) || list[0];
        if (!cancelled) setDefaultAddress(preferred || null);
      } catch {
        if (!cancelled) setDefaultAddress(null);
      }
    };
    if (loggedIn) loadAddresses();
    return () => { cancelled = true; };
  }, [savedAddresses, selectedAddressId, loggedIn]);

  useEffect(() => {
    if (!isEcommerceFlow || !defaultAddress?.pincode) { setCourierServiceable(null); return undefined; }
    const pincode = String(defaultAddress.pincode).replace(/\D/g, '').slice(0, 6);
    if (pincode.length !== 6) { setCourierServiceable(null); return undefined; }
    let cancelled = false;
    (async () => {
      setCheckingServiceability(true);
      try {
        const res = await checkShippingServiceability({ pincode, cod: selectedPayment === 'COD' });
        // false only when the admin chose to block pincodes the courier refuses
        if (!cancelled) setCourierServiceable(res?.serviceable !== false);
      } catch {
        if (!cancelled) setCourierServiceable(true);
      } finally {
        if (!cancelled) setCheckingServiceability(false);
      }
    })();
    return () => { cancelled = true; };
  }, [defaultAddress?.pincode, isEcommerceFlow, selectedPayment]);

  useEffect(() => { window.scrollTo(0, 0); }, [currentStep]);

  const address = defaultAddress ? {
    ...defaultAddress,
    address: defaultAddress.address || defaultAddress.addressLine,
  } : null;

  const checkoutContent = config?.checkoutContent || null;
  const codAllowed = config?.codEnabled !== false;
  useEffect(() => {
    if (!codAllowed && selectedPayment === 'COD') setSelectedPayment('UPI');
  }, [codAllowed, selectedPayment]);

  const belowMinimum = bill && bill.minOrderAmount > 0 && bill.subtotal < bill.minOrderAmount;
  const etaText = (() => {
    const mins = checkoutItems.map((i) => Number(i.deliveryPromiseMinutes)).filter(Boolean);
    if (mins.length) return `Estimated Delivery in ${Math.min(...mins)}–${Math.max(...mins) + 15} min`;
    return isEcommerceFlow ? 'Estimated Delivery: standard courier' : null;
  })();

  const applyCode = async (rawCode) => {
    const code = String(rawCode || '').trim().toUpperCase();
    if (!code) { toast.error(t('checkout.enterCoupon')); return; }
    try {
      // Priced by the server on the real cart, so seller coupons and limits are exact.
      const { cart: priced } = await fetchCartItems(undefined, code, tip);
      if (!priced) throw new Error(t('checkout.invalidCoupon'));
      if (priced.couponError) throw new Error(priced.couponError);
      const discount = Number(priced.couponDiscount) || 0;
      if (discount <= 0) throw new Error(t('checkout.invalidCoupon'));
      setAppliedCoupon(code);
      writeCoupon(getMarketplaceTab(), code);
      setCouponCode('');
      setSheet(null);
      setCouponMessage(`Best Offer Applied! You Save ${formatPrice(discount)}`);
      toast.success(t('checkout.couponApplied'));
    } catch (err) {
      setAppliedCoupon('');
      setCouponMessage('');
      toast.error(err?.message || t('checkout.invalidCoupon'));
    }
  };

  const handleApplyCoupon = () => applyCode(couponCode);
  const couponNote = appliedCoupon ? (couponMessage || (bill?.couponDiscount > 0 ? `${appliedCoupon} applied! You save ${formatPrice(bill.couponDiscount)}` : '')) : '';
  const removeCoupon = () => { setAppliedCoupon(''); setCouponMessage(''); writeCoupon(getMarketplaceTab(), ''); };
  const saveTip = (amount) => { setTip(Math.max(0, Math.min(500, Math.round(Number(amount) || 0)))); setSheet(null); };

  const changeQuantity = async (item, delta) => {
    if (busyLine || buyNowItem) return;
    setBusyLine(item.cartId);
    try {
      await updateCartItemQuantity(item, delta);
      await loadCart(appliedCoupon);
    } catch (e) {
      toast.error(e?.message || 'Could not update quantity');
      await loadCart(appliedCoupon);
    } finally {
      setBusyLine(null);
    }
  };

  const removeLine = async (item) => {
    if (buyNowItem) return;
    try {
      await removeCartItemById(item.cartId || item.itemKey || item.productId);
      const fetched = await loadCart(appliedCoupon);
      if (!fetched?.items?.length && !hasPuja) navigate(shopNowLink.replace(/^\/$/, '/vendor/home'));
    } catch (e) {
      toast.error(e?.message || 'Could not remove item');
    }
  };

  // A new customer has no saved address, but we already know where they are.
  const canUseLiveLocation = Boolean(
    liveLocation?.latitude != null && liveLocation?.longitude != null
    && (liveLocation.addressLine || liveLocation.formattedAddress)
    && /^\d{6}$/.test(String(liveLocation.pincode || ''))
  );

  const useLiveLocationAsAddress = async () => {
    if (!canUseLiveLocation || savingLiveAddress) return;
    setSavingLiveAddress(true);
    try {
      const profile = await getProfile().catch(() => null);
      const me = profile?.data ?? profile ?? {};
      const phone = String(me.phone || '').replace(/\D/g, '').slice(-10);
      if (phone.length !== 10) {
        toast.error('Add your phone number to your profile, or add an address manually.');
        navigate('/profile/addresses');
        return;
      }
      const created = await createAddress({
        type: 'HOME',
        name: me.name || 'Me',
        phone,
        addressLine: liveLocation.addressLine || liveLocation.formattedAddress,
        city: liveLocation.city || undefined,
        state: liveLocation.state || undefined,
        pincode: String(liveLocation.pincode),
        latitude: liveLocation.latitude,
        longitude: liveLocation.longitude,
        placeId: liveLocation.placeId || undefined,
        isDefault: true,
      });
      const saved = created?.data ?? created;
      setDefaultAddress(saved);
      if (saved?.id || saved?._id) setSelectedAddress(saved.id || saved._id);
      toast.success('Delivering to your current location');
    } catch (err) {
      toast.error(err?.message || 'Could not use your location. Please add an address.');
    } finally {
      setSavingLiveAddress(false);
    }
  };

  // The Payment step is in the URL, so a refresh or a shared link can land straight on it. It must
  // still honour the checks "Proceed to Payment" makes: shop open and the minimum order value.
  // (The server enforces both again when the order is placed.)
  useEffect(() => {
    if (currentStep !== 3 || loading) return;
    // Puja alone has nothing to pay now, so it has no Payment step.
    if (pujaOnly) { setStepInUrl(2, true); return; }
    if (!bill) return;
    if (isShopClosed) {
      toast.error(closedStatus?.message || 'We are closed right now. Orders open again at 6:00 AM.');
      setStepInUrl(2, true);
    } else if (belowMinimum) {
      toast.error(`Minimum order value is ${formatPrice(bill.minOrderAmount)}`);
      setStepInUrl(2, true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentStep, loading, bill, belowMinimum, isShopClosed, pujaOnly]);

  const pujaStops = () => {
    if (!hasPuja || !puja.blocked) return false;
    toast.error(puja.ready ? 'Fix the highlighted puja booking first' : 'Checking puja availability — please try again in a moment');
    return true;
  };

  const goToPayment = () => {
    if (pujaStops()) return;
    if (isShopClosed) { toast.error(closedStatus?.message || 'We are closed right now. Orders open again at 6:00 AM.'); return; }
    if (!defaultAddress) { toast.error('Add a delivery address to continue'); return; }
    if (belowMinimum) { toast.error(`Minimum order value is ${formatPrice(bill.minOrderAmount)}`); return; }
    if (isEcommerceFlow && courierServiceable === false) { toast.error(t('checkout.courierUnavailableChoose')); return; }
    setStepInUrl(3);
  };

  // Back from Payment goes to the order summary — never out of checkout, never to Home.
  const backFromPayment = () => {
    if ((window.history.state?.idx ?? 0) > 0) navigate(-1);
    else setStepInUrl(2, true);
  };

  /** Puja alone: nothing is paid now, so this books and shows the booking. */
  const placePujaOnly = async () => {
    if (processing) return;
    if (!isAuthenticated('customer')) { requestLogin('Please login to book your puja'); return; }
    if (pujaStops()) return;
    setProcessing(true);
    const booked = await bookCart();
    if (!booked.ok) { setProcessing(false); toast.error(booked.message); return; }
    keepBookings(booked);
    const ids = booked.bookings.map((b) => b.id);
    toast.success(ids.length > 1 ? `${ids.length} bookings placed` : 'Booking placed');
    navigate(ids.length > 1 ? `${PUJA_BOOKINGS_PATH}?placed=${ids.length}` : `${bookingPath(ids[0])}?new=1`, { replace: true });
  };

  const placeOrder = async () => {
    if (processing || quoting) return;
    if (pujaStops()) return;
    if (isShopClosed) { toast.error(closedStatus?.message || 'We are closed right now. Orders open again at 6:00 AM.'); return; }
    if (!isAuthenticated('customer')) { requestLogin('Please login to continue checkout'); return; }
    if (isEcommerceFlow && courierServiceable === false) { toast.error(t('checkout.courierUnavailable')); return; }
    setProcessing(true);
    // Both or nothing: the puja slots are taken first, and given back if the product order does not go through.
    let booked = null;
    let committed = false; // the order is placed (COD) or money has moved: the bookings must then stay
    try {
      const addressId = defaultAddress?.id || defaultAddress?._id;
      if (!addressId) throw new Error(t('checkout.addAddressFirst'));

      const paymentMethod = PAYMENT_METHOD_MAP[selectedPayment] || 'upi';
      const itemTab = checkoutItems.find((it) => it.marketplaceTab)?.marketplaceTab;
      const themeTab = isMithilakFlow ? 'mithilak' : isQuickShopFlow ? 'quick_shop' : isFreshGroceryFlow ? 'groceries_fresh' : getMarketplaceTab();
      // Checking out a cart: that cart's own tab decides everything.
      const resolvedTab = (!buyNowItem && cartTab) || itemTab || themeTab;
      const resolvedFlow = TAB_TO_COMMERCE_FLOW[resolvedTab] || getCommerceFlow();

      const buyNowItems = buyNowItem ? [{
        productId: buyNowItem.productId || buyNowItem._id || buyNowItem.id,
        ...(buyNowItem.listingId ? { listingId: buyNowItem.listingId } : {}),
        variantId: buyNowItem.variantId || null,
        quantity: Number(buyNowItem.quantity || buyNowItem.qty) || 1,
      }] : null;

      if (hasPuja) {
        const res = await bookCart();
        if (!res.ok) throw new Error(res.message);
        booked = res;
      }

      const result = await createOrder({
        addressId,
        paymentMethod,
        commerceFlow: resolvedFlow,
        ...(buyNowItems ? { items: buyNowItems } : {}),
        ...(appliedCoupon ? { couponCode: appliedCoupon } : {}),
        ...(tip > 0 ? { tipAmount: tip } : {}),
        ...(giftCode ? { giftCardCode: giftCode } : {}),
        ...(useWallet ? { useWallet: true } : {}),
        ...(quote ? { expectedTotal: quote.total } : {}),
      });

      let paymentStatus = result.paymentStatus || result.payment?.paymentStatus;
      if (paymentMethod === 'cod' || paymentStatus === 'paid') committed = true;

      if (paymentMethod !== 'cod' && paymentStatus !== 'paid') {
        const paymentInit = result.payment?.keyId || result.payment?.mockPayment
          ? result.payment
          : await initiatePayment({ orderId: result.orderId, paymentMethod });

        if (paymentInit.paymentStatus === 'paid') {
          paymentStatus = 'paid';
        } else if (import.meta.env.DEV && (paymentInit.mockPayment || paymentInit.provider === 'mock')) {
          paymentStatus = 'paid';
        } else if (paymentInit.keyId) {
          const razorpayResult = await openRazorpayCheckout({
            keyId: paymentInit.keyId,
            amountInPaise: paymentInit.amountInPaise,
            providerOrderId: paymentInit.providerOrderId || paymentInit.providerPaymentId,
            orderId: result.orderId,
            prefill: { name: address?.name, contact: address?.phone },
            preferredMethod: paymentMethod,
            singleAttempt: Boolean(booked),
          });
          committed = true;
          const verified = await verifyPayment({
            orderId: result.orderId,
            providerPaymentId: razorpayResult.providerPaymentId,
            providerOrderId: razorpayResult.providerOrderId,
            signature: razorpayResult.signature,
          });
          paymentStatus = verified.paymentStatus;
        } else {
          throw new Error(t('checkout.onlineUnavailable'));
        }
      }

      if (paymentMethod !== 'cod' && paymentStatus !== 'paid') throw new Error(t('checkout.paymentNotCompleted'));
      committed = true;
      if (booked) keepBookings(booked);

      const newOrder = {
        id: result.orderNumber || result.orderId,
        status: result.status || 'Confirmed',
        date: new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }),
        items: checkoutItems.map((item) => ({ name: item.name || item.title, price: item.price, image: item.image || item.img })),
      };
      addOrder(newOrder);
      // Buy Now bypasses the cart, so the cart's other items must survive it.
      if (!buyNowItems) { await clearCart(resolvedTab); writeCoupon(resolvedTab, ''); }
      dispatchCartUpdated();
      const pujaBookings = booked?.bookings.map((b) => ({ id: b.id, ritualName: b.ritualName, panditName: b.panditName, date: b.date, slot: b.slot }));
      navigate('/order-confirmation', { state: { placedOrder: newOrder, checkoutItems, pujaBookings } });
    } catch (err) {
      console.error('Order failed', err);
      let pujaNote = '';
      if (booked) {
        if (committed) {
          keepBookings(booked);
          pujaNote = ' Your puja is booked — see My Bookings.';
        } else if (await releaseBookings(booked)) {
          pujaNote = ' Your puja was not booked either.';
        } else {
          keepBookings(booked);
          pujaNote = ' Your puja is booked — you can cancel it from My Bookings.';
        }
      }
      if (err?.status === 401) { requestLogin('Please login to continue checkout'); return; }
      const message = err?.message || t('checkout.couldNotPlace');
      toast.error((message.includes('Insufficient stock')
        ? t('checkout.itemsOutOfStock')
        : /payment|razorpay|another method/i.test(message) ? t('checkout.onlinePaymentFailed') : message) + pujaNote);
    } finally {
      setProcessing(false);
    }
  };

  // The bill is always the server's: same inputs as the order itself.
  const buyNowLines = useMemo(() => (buyNowItem ? [{
    productId: buyNowItem.productId || buyNowItem._id || buyNowItem.id,
    ...(buyNowItem.listingId ? { listingId: buyNowItem.listingId } : {}),
    variantId: buyNowItem.variantId || null,
    quantity: Number(buyNowItem.quantity || buyNowItem.qty) || 1,
  }] : null), [buyNowItem]);
  const quoteMethod = currentStep === 3 ? (PAYMENT_METHOD_MAP[selectedPayment] || 'upi') : null;
  const orderFlow = () => {
    const itemTab = checkoutItems.find((it) => it.marketplaceTab)?.marketplaceTab;
    const themeTab = isMithilakFlow ? 'mithilak' : isQuickShopFlow ? 'quick_shop' : isFreshGroceryFlow ? 'groceries_fresh' : getMarketplaceTab();
    return TAB_TO_COMMERCE_FLOW[(!buyNowItem && cartTab) || itemTab || themeTab] || getCommerceFlow();
  };
  const quoteSeq = useRef(0);
  useEffect(() => {
    if (!loggedIn || loading || !checkoutItems.length) return undefined;
    const seq = ++quoteSeq.current;
    setQuoting(true);
    quoteOrder({
      commerceFlow: orderFlow(),
      ...(buyNowLines ? { items: buyNowLines } : {}),
      ...(quoteMethod ? { paymentMethod: quoteMethod } : {}),
      ...(appliedCoupon ? { couponCode: appliedCoupon } : {}),
      ...(tip > 0 ? { tipAmount: tip } : {}),
      ...(giftCode ? { giftCardCode: giftCode } : {}),
      ...(useWallet ? { useWallet: true } : {}),
    }).then((q) => {
      if (seq !== quoteSeq.current) return;
      setQuote(q);
      if (q.giftCardError && giftCode) { setGiftCode(''); toast.error(q.giftCardError); }
    }).catch((e) => {
      if (seq !== quoteSeq.current) return;
      setQuote(null);
      if (e?.status === 401) requestLogin('Please login to continue checkout');
    }).finally(() => { if (seq === quoteSeq.current) setQuoting(false); });
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loggedIn, loading, checkoutItems, buyNowLines, quoteMethod, appliedCoupon, tip, giftCode, useWallet]);

  // Header and page tint follow the active tab's theme (admin Tab Themes), never a fixed colour.
  const headerBg = design.headerClass;
  const pageBg = design.rootClass;

  const renderHeader = (title, onBack, { showHome = true } = {}) => (
    <header className={`sticky top-0 z-50 px-3 h-[52px] flex items-center gap-3 ${headerBg}`} style={design.headerStyle}>
      <button type="button" aria-label="Back" onClick={onBack} className="w-10 h-10 rounded-full bg-white shadow-sm flex items-center justify-center text-slate-800 active:scale-95 transition-transform flex-shrink-0">
        <ArrowLeft size={19} strokeWidth={2.5} />
      </button>
      <h1 className="flex-1 min-w-0 text-[17px] font-bold truncate text-center">{title}</h1>
      {showHome ? (
        <Link to={shopNowLink} aria-label="Home" className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0">
          <Home size={20} />
        </Link>
      ) : <span aria-hidden className="w-10 h-10 flex-shrink-0" />}
    </header>
  );

  if (!loggedIn) {
    return (
      <div className={`min-h-screen ${pageBg}`} style={design.rootStyle}>
        {renderHeader("Checkout", () => navigate(-1))}
        <LoginRequiredCard title="Please login to continue checkout" subtitle="Your items are safe. Log in and you will come right back here." />
      </div>
    );
  }

  if (processing) {
    return (
      <div className={`min-h-screen flex items-center justify-center fixed inset-0 z-[1000] px-4 ${pageBg}`} style={design.rootStyle}>
        <div className="bg-white rounded-3xl p-8 border border-slate-100 shadow-xl max-w-sm w-full text-center flex flex-col items-center">
          <Loader2 size={46} className="animate-spin mb-5" style={{ color: accentHex }} />
          <p className="text-[17px] font-bold text-slate-900">{t('checkout.processingOrder')}</p>
          <p className="text-[13px] text-slate-500 mt-1.5">{t('checkout.doNotClose')}</p>
        </div>
      </div>
    );
  }

  if (!loading && cartFailed && hasPuja && !hasProducts) {
    // Booking only the puja while the products could not be read would split the checkout.
    return (
      <div className={`min-h-screen ${pageBg}`} style={design.rootStyle}>
        {renderHeader("Checkout", () => navigate(-1))}
        <div className="flex flex-col items-center text-center px-6 py-20" role="alert">
          <p className="text-[16px] font-bold text-slate-900">We could not load your cart</p>
          <button type="button" onClick={() => window.location.reload()} className="mt-5 h-12 px-8 rounded-full text-white font-bold text-[14px]" style={{ background: accentHex }}>Try again</button>
        </div>
      </div>
    );
  }

  if (!loading && !hasProducts && !hasPuja) {
    return (
      <div className={`min-h-screen ${pageBg}`} style={design.rootStyle}>
        {renderHeader("Checkout", () => navigate(-1))}
        <div className="flex flex-col items-center text-center px-6 py-20">
          <p className="text-[17px] font-bold text-slate-900">{t('cart.empty')}</p>
          <Link to={shopNowLink} className="mt-6 px-10 h-12 inline-flex items-center rounded-full text-white font-bold text-[14px]" style={{ background: accentHex }}>
            {t('cart.shopNow')}
          </Link>
        </div>
      </div>
    );
  }

  const payLabel = bill ? formatPrice(bill.total, bill.total % 1 !== 0) : '';

  const sd = designSummary;
  const summaryEls = {
    address: (
      <DesignSection id="address">
        <section className="cd-card">
          <div className="flex items-start gap-2">
            <MapPin size={21} className="flex-shrink-0 mt-0.5" style={{ color: accentHex }} fill="currentColor" />
            <div className="flex-1 min-w-0">
              <p className="text-[14.5px] font-bold cd-heading leading-tight">
                {sd.title('address', address ? `Deliver to ${titleCase(address.type || 'Home')}` : t('checkout.selectAddress'))}
              </p>
              {address ? (
                <p className="text-[12px] mt-0.5 leading-snug line-clamp-3 cd-text">
                  <span className="font-semibold">{address.name}</span>{address.phone ? ` · ${address.phone}` : ''}
                  <br />
                  {address.address}{address.pincode && !String(address.address || '').includes(String(address.pincode)) ? ` - ${address.pincode}` : ''}
                </p>
              ) : (
                <div className="mt-2 space-y-2">
                  {canUseLiveLocation && (
                    <button
                      type="button"
                      onClick={useLiveLocationAsAddress}
                      disabled={savingLiveAddress}
                      className="w-full p-2.5 rounded-xl border border-slate-200 bg-slate-50/80 hover:bg-slate-50 flex items-center justify-between gap-2 text-left disabled:opacity-60 transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="text-[11px] font-extrabold uppercase tracking-wider" style={{ color: accentHex }}>
                          {savingLiveAddress ? 'Saving current location…' : 'Use Current Location'}
                        </p>
                        <p className="text-[12.5px] font-semibold text-slate-800 line-clamp-2 mt-0.5">
                          {liveLocation.shortLabel || liveLocation.formattedAddress}
                        </p>
                      </div>
                      <span className="px-2.5 py-1 rounded-lg text-[11px] font-bold text-white flex-shrink-0" style={{ background: accentHex }}>
                        Select
                      </span>
                    </button>
                  )}
                  <button type="button" onClick={() => navigate('/profile/addresses')} className="text-[12.5px] font-bold underline min-h-[32px]" style={{ color: accentHex }}>
                    + Add a new address
                  </button>
                </div>
              )}
              {etaText && address && (
                <p data-testid="estimated-delivery" className="flex items-center gap-1.5 mt-1.5 text-emerald-700 text-[13px] font-bold"><Clock size={14} /> {etaText}</p>
              )}
            </div>
            {address && (
              <button type="button" onClick={() => navigate('/profile/addresses')} className="text-[13px] font-bold flex items-center flex-shrink-0 min-h-[36px]" style={{ color: accentHex }}>
                Change <ChevronRight size={15} />
              </button>
            )}
          </div>
          {isEcommerceFlow && defaultAddress?.pincode && (
            <div className="mt-2 pt-2 border-t border-slate-100 text-[11.5px]">
              {checkingServiceability ? (
                <p className="font-semibold text-slate-500 flex items-center gap-2"><Loader2 size={13} className="animate-spin" /> {t('checkout.checkingCourier', { pin: defaultAddress.pincode })}</p>
              ) : courierServiceable === false ? (
                <p className="font-bold text-red-600">{t('checkout.courierUnavailablePin', { pin: defaultAddress.pincode })}</p>
              ) : courierServiceable ? (
                <p className="font-semibold text-emerald-700 flex items-center gap-1.5"><Truck size={13} /> {t('checkout.courierAvailablePin', { pin: defaultAddress.pincode })}</p>
              ) : null}
            </div>
          )}
        </section>
      </DesignSection>
    ),

    freeDelivery: <DesignSection id="freeDelivery" plain><FreeDeliveryBar bill={bill} /></DesignSection>,

    items: (
      <>
      <DesignSection id="items">
        <section className="cd-card">
          <h2 className="flex items-center gap-2 text-[16px] font-bold cd-heading mb-2.5"><ShoppingCart size={19} /> {sd.title('items', 'Your Cart Items')} ({checkoutItems.length})</h2>
          <div className="divide-y divide-slate-100">
            {checkoutItems.map((item, idx) => (
              <div key={item.cartId || idx} className="cd-row">
                <CartLine
                  item={item}
                  editable={!buyNowItem}
                  busy={busyLine === item.cartId}
                  limitMessage={cart?.limits?.message}
                  onIncrease={() => changeQuantity(item, 1)}
                  onDecrease={() => changeQuantity(item, -1)}
                  onRemove={() => setItemToRemove(item)}
                />
              </div>
            ))}
          </div>
        </section>
      </DesignSection>
      {hasPuja && <DesignSection id="items"><PujaCartSection puja={puja} accentHex={accentHex} /></DesignSection>}
      </>
    ),

    // Coupon: ticket tile, title, input and APPLY on one compact row
    coupon: buyNowItem ? null : (
      <DesignSection id="coupon">
        <section className="cd-card">
          <div className="flex items-center gap-2.5">
            <span className="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: `${accentHex}22` }}><Percent size={20} style={{ color: accentHex }} /></span>
            <div className="flex-1 min-w-0">
              <h2 className="text-[14px] font-bold cd-heading leading-tight">{sd.title('coupon', t('cart.applyCoupon'))}</h2>
              <div className="flex gap-1.5 mt-1">
                <input
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                  placeholder={t('checkout.enterCode')}
                  aria-label="Coupon code"
                  className="flex-1 min-w-0 h-9 border border-slate-300 rounded-lg px-2.5 text-[13px] font-semibold uppercase focus:outline-none bg-white"
                />
                <button type="button" onClick={handleApplyCoupon} className="px-4 h-9 cd-btn text-white text-[12.5px] font-bold active:scale-95" style={{ background: accentHex }}>
                  {t('auto.apply')}
                </button>
              </div>
            </div>
          </div>
          {appliedCoupon && couponNote ? (
            <div className="mt-2 flex items-center gap-2" data-testid="best-offer-applied">
              <div className="flex-1"><AppliedStrip message={couponNote} /></div>
              <button type="button" onClick={removeCoupon} className="h-9 px-2 text-[12px] font-bold text-slate-600 underline flex-shrink-0">Remove</button>
            </div>
          ) : (
            <BestOffer subtotal={bill?.subtotal || 0} accentHex={accentHex} onApply={applyCode} onMore={() => setSheet('offers')} />
          )}
        </section>
      </DesignSection>
    ),

    actions: buyNowItem ? null : (
      <DesignSection id="actions">
        <ActionCards content={checkoutContent} tip={tip} couponApplied={appliedCoupon} onTip={() => setSheet('tip')} onOffers={() => setSheet('offers')} />
      </DesignSection>
    ),

    bill: (
      <DesignSection id="bill">
        <BillSummary bill={bill} title={sd.title('bill', 'Order Details')} />
        {hasPuja && <div className="mt-2"><PujaTotals puja={puja} bill={bill} /></div>}
      </DesignSection>
    ),

    policy: <DesignSection id="policy"><PolicyBox content={checkoutContent} to="/cancellation-returns" /></DesignSection>,

    trust: <DesignSection id="trust"><TrustBlock content={checkoutContent} /></DesignSection>,

    safePayments: <DesignSection id="safePayments" plain><SafePayments title={sd.title('safePayments')} /></DesignSection>,

    terms: (
      <DesignSection id="terms" plain>
        <p className="text-[11px] text-slate-500 text-center leading-snug px-3">
          {t('auth.termsText')} <Link to="/terms" className="underline">{t('auth.termsOfUse')}</Link> {t('auth.and')} <Link to="/privacy" className="underline">{t('auth.privacyPolicy')}</Link>
        </p>
      </DesignSection>
    ),
  };

  // With puja alone there is no delivery, coupon or payment to show.
  const SummaryStep = (
    <div className="flex flex-col pb-24" style={{ gap: 'var(--cd-gap)', padding: '0 var(--cd-px) 96px' }}>
      {pujaOnly ? (
        <>
          <PujaCartSection puja={puja} accentHex={accentHex} />
          <PujaTotals puja={puja} />
          {summaryEls.terms}
        </>
      ) : (
        <OrderedSections design={designSummary} elements={summaryEls} />
      )}
    </div>
  );

  const PaymentMethodIcon = ({ id, Icon }) => {
    if (id === 'PHONEPE') {
      return (
        <svg viewBox="0 0 32 32" className="w-6 h-6" aria-hidden="true">
          <circle cx="16" cy="16" r="14" fill="#fff" fillOpacity="0.18" />
          <path d="M19.5 11.5h-4.2v4.1h4.1c1.3 0 2.1-.8 2.1-2s-.8-2.1-2-2.1zm.2-2.8c2.8 0 4.8 1.9 4.8 4.8 0 3-2 4.9-4.9 4.9h-4.3v5.1h-3.1V8.7h7.5z" fill="#fff" />
        </svg>
      );
    }
    if (id === 'GPAY') {
      return (
        <svg viewBox="0 0 32 32" className="w-6 h-6" aria-hidden="true">
          <path d="M16 7a9 9 0 0 1 6.1 2.4l-2.5 2.5A5.4 5.4 0 0 0 16 10.5c-2.5 0-4.6 1.7-5.3 4H7.1A9 9 0 0 1 16 7z" fill="#EA4335" />
          <path d="M7.1 17.5h3.6c.7 2.3 2.8 4 5.3 4 1.4 0 2.6-.4 3.5-1.2l2.8 2.2A9 9 0 0 1 7.1 17.5z" fill="#34A853" />
          <path d="M24.8 16c0-.7-.1-1.3-.2-2H16v3.8h5c-.2 1.2-.9 2.2-1.9 2.9l2.8 2.2c1.8-1.6 2.9-4 2.9-6.9z" fill="#4285F4" />
          <path d="M10.7 14.5a5.5 5.5 0 0 0 0 3H7.1a9 9 0 0 1 0-3h3.6z" fill="#FBBC05" />
        </svg>
      );
    }
    if (id === 'PAYTM') {
      return (
        <svg viewBox="0 0 32 32" className="w-6 h-6" aria-hidden="true">
          <rect x="4" y="10" width="24" height="12" rx="3" fill="#fff" />
          <text x="16" y="18.5" textAnchor="middle" fontSize="8" fontWeight="900" fill="#002E6E" fontFamily="sans-serif">Paytm</text>
        </svg>
      );
    }
    if (id === 'GIFT_CARD') {
      return <Gift size={21} className="text-white" />;
    }
    return <Icon size={21} className="text-white" />;
  };

  const paymentOptions = [
    { id: 'PHONEPE', key: 'phonepe', label: 'PhonePe', sub: 'Pay directly with PhonePe UPI', tile: '#5F259F' },
    { id: 'GPAY', key: 'gpay', label: 'Google Pay', sub: 'Pay directly with GPay UPI', tile: '#FFFFFF', bordered: true },
    { id: 'PAYTM', key: 'paytm', label: 'Paytm', sub: 'Pay directly with Paytm UPI', tile: '#00BAF2' },
    { id: 'UPI', key: 'upi', label: 'Other UPI Apps (BHIM, CRED, Amazon)', sub: 'Pay using any UPI app or UPI ID', icon: Smartphone, tile: '#4F46E5' },
    { id: 'CARD', key: 'card', label: 'Credit / Debit / ATM Card', sub: 'Visa, Mastercard, RuPay', icon: CreditCard, tile: '#2563EB' },
    { id: 'GIFTCARD', key: 'giftcard', label: 'Mithilakart Gift Card', sub: 'Redeem your Mithilakart gift card balance', icon: Gift, tile: '#F59E0B', isGiftCardOption: true },
    { id: 'GIFT_CARD', key: 'giftcard', label: 'MithilaKart Gift Card', sub: 'Redeem your MithilaKart gift card balance', icon: Gift, tile: '#D97706' },
    ...(codAllowed ? [{ id: 'COD', key: 'cod', label: 'Cash on Delivery', sub: 'Pay at your doorstep', icon: Banknote, tile: '#16A34A' }] : []),
  ];
  const billTab = quote?.marketplaceTab || cartTab;
  const cashbackCfg = config?.cashback;
  const cashbackShown = cashbackCfg?.enabled && (!cashbackCfg.tabs?.length || !billTab || cashbackCfg.tabs.includes(billTab)) ? cashbackCfg : null;
  const paymentOffers = checkoutContent?.paymentOffers || {};
  const pd = designPayment;
  const activePaymentOffers = paymentOptions.filter((o) => paymentOffers[o.key]);

  const paymentEls = {
    coupons: (
      <DesignSection id="coupons">
        <section className="cd-card">
          <h2 className="flex items-center gap-2 text-[16px] font-bold cd-heading mb-2.5"><Percent size={18} style={{ color: accentHex }} /> {pd.title('coupons', 'Payment Offers')}</h2>
          {activePaymentOffers.length > 0 ? (
            <div className="divide-y divide-dashed divide-slate-200">
              {activePaymentOffers.map((o) => (
                <button key={o.id} type="button" onClick={() => setSelectedPayment(o.id)} className="w-full py-2.5 first:pt-0 last:pb-0 flex items-center gap-2.5 text-left min-h-[44px]">
                  <span className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center flex-shrink-0">
                    <Percent size={16} />
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-[13px] font-bold text-slate-900">{o.label}</span>
                    <span className="block text-[12px] font-semibold text-emerald-700">{paymentOffers[o.key]}</span>
                  </span>
                  <span className="text-[12px] font-bold px-2.5 py-1 rounded-lg border" style={{ color: accentHex, borderColor: accentHex }}>
                    {selectedPayment === o.id ? 'Selected' : 'Use'}
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <p className="text-[12.5px] text-slate-500">No extra bank/UPI payment offers active right now. Select a payment method below.</p>
          )}
        </section>
      </DesignSection>
    ),

    methods: (
      <DesignSection id="methods">
        <section className="cd-card">
          <h2 className="flex items-center gap-2 text-[16px] font-bold cd-heading mb-2.5"><Landmark size={18} style={{ color: accentHex }} /> {pd.title('methods', 'Select Payment Method')}</h2>
          <div role="radiogroup" aria-label="Payment method" className="space-y-2.5">
            {paymentOptions.map(({ id, key, label, sub, icon: Icon, tile, bordered }) => {
              const checked = selectedPayment === id;
              const earn = bill?.cashback?.offers?.[PAYMENT_METHOD_MAP[id]] || 0;
              const offer = earn > 0 ? `${formatPrice(earn)} cashback` : paymentOffers[key];
              return (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={checked}
                  onClick={() => { if (id === "GIFTCARD") { document.querySelector("[data-testid=order-credits]")?.scrollIntoView({ behavior: "smooth", block: "center" }); } else { setSelectedPayment(id); } }}
                  className="w-full flex items-center gap-3 p-3 min-h-[64px] text-left rounded-xl border-2 transition-colors"
                  style={checked ? { borderColor: accentHex, background: `${accentHex}12` } : { borderColor: '#E2E8F0', background: '#fff' }}
                >
                  <span className={`w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 ${bordered ? 'border border-slate-200' : ''}`} style={{ background: tile }}>
                    <PaymentMethodIcon id={id} Icon={Icon} />
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-[15px] font-bold text-slate-900 leading-tight">{label}</span>
                    <span className="block text-[12.5px] text-slate-500 leading-tight mt-0.5">{id === 'COD' && config?.codHandlingFee > 0 ? `Pay at your doorstep · +${formatPrice(config.codHandlingFee)} fee` : sub}</span>
                    {offer && <span className="block text-[12px] font-semibold text-emerald-700 leading-tight mt-0.5">{offer}</span>}
                  </span>
                  <span className="w-6 h-6 rounded-full border-2 flex items-center justify-center flex-shrink-0" style={{ borderColor: checked ? accentHex : '#CBD5E1' }}>
                    {checked && <span className="w-3 h-3 rounded-full" style={{ background: accentHex }} />}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="mt-2">
            {cashbackShown ? (
              <CashbackBanner cashback={cashbackShown} accentHex={accentHex} onMore={() => setSheet('cashback')} />
            ) : (
              <div className="rounded-lg px-2.5 py-2 flex items-center gap-2.5 bg-slate-50 border border-slate-200/70">
                <Gift size={20} style={{ color: accentHex }} className="flex-shrink-0" />
                <p className="flex-1 text-[12px] font-semibold text-slate-600 leading-tight">
                  Cashback rewards are managed by MithilaKart Admin. No active cashback promo on this tab right now.
                </p>
              </div>
            )}
          </div>
          {import.meta.env.DEV && (
            <p className="mt-1.5 rounded-lg bg-blue-50 text-blue-900 text-[11px] px-2.5 py-1.5">
              Razorpay test mode: use card <span className="font-mono">4111 1111 1111 1111</span> or UPI <span className="font-mono">success@razorpay</span>.
            </p>
          )}
        </section>
      </DesignSection>
    ),

    orderSummary: (
      <DesignSection id="orderSummary">
        <section className="cd-card">
          <h2 className="flex items-center gap-2 text-[16px] font-bold cd-heading mb-2.5"><FileText size={18} style={{ color: accentHex }} /> {pd.title('orderSummary', 'Order Summary')} ({checkoutItems.length} {checkoutItems.length === 1 ? 'Item' : 'Items'})</h2>
          <div className="divide-y divide-slate-100">
            {checkoutItems.map((item, idx) => (
              <div key={item.cartId || idx} className="cd-row">
                <CartLine item={item} editable={false} />
              </div>
            ))}
          </div>
          <div className="border-t border-slate-200 pt-2 mt-1">
            <BillSummary bill={bill} bare title="Order Details" />
          </div>
        </section>
        {hasPuja && (
          <div className="mt-2 space-y-2">
            <PujaCartSection puja={puja} editable={false} accentHex={accentHex} />
            <PujaTotals puja={puja} bill={bill} />
          </div>
        )}
      </DesignSection>
    ),

    credits: (
      <DesignSection id="credits">
        <section className="cd-card">
          <OrderCredits bill={bill} accentHex={accentHex} giftCode={giftCode} onApplyGift={setGiftCode} onRemoveGift={() => setGiftCode('')} useWallet={useWallet} onWallet={setUseWallet} busy={quoting} />
        </section>
      </DesignSection>
    ),

    safePayments: <DesignSection id="safePayments" plain><SafePayments title={pd.title('safePayments')} /></DesignSection>,

    note: (
      <DesignSection id="note" plain>
        <p className="flex items-center justify-center gap-1.5 text-[11.5px] text-slate-500 font-medium">
          <ShieldCheck size={14} /> {pd.title('note', t('checkout.happyCustomers'))}
        </p>
      </DesignSection>
    ),
  };

  const PaymentStep = (
    <div className="flex flex-col" style={{ gap: 'var(--cd-gap)', padding: '0 var(--cd-px) 96px' }}>
      <OrderedSections design={designPayment} elements={paymentEls} />
    </div>
  );

  return (
    <CartDesignProvider design={design}>
    <div className={`min-h-screen font-sans text-slate-800 relative ${pageBg}`} style={design.rootStyle}>
      {currentStep === 3
        ? renderHeader('Payment', backFromPayment, { showHome: false })
        : renderHeader(pujaOnly ? 'Booking Summary' : loading && hasPuja ? 'Checkout' : 'Order Summary', () => navigate(-1))}
      {!pujaOnly && !(loading && hasPuja) && <CheckoutStepper current={currentStep} accentHex={accentHex} />}
      <PageBanners page={currentStep === 3 ? 'payment' : 'checkout'} className="max-w-xl mx-auto px-3 pt-2" />
      {hasPuja && currentStep === 2 && <PageBanners page="puja_checkout" flow="mithilak" className="max-w-xl mx-auto px-3 pt-2" />}

      <main className="max-w-xl mx-auto pt-1">
        {loading ? (
          <div className="px-3 mt-2 space-y-2 animate-pulse" aria-busy>
            <div className="h-20 rounded-xl bg-white" /><div className="h-36 rounded-xl bg-white" /><div className="h-44 rounded-xl bg-white" />
          </div>
        ) : currentStep === 2 ? SummaryStep : PaymentStep}
      </main>

      {sheet === 'tip' && <TipSheet value={tip} accentHex={accentHex} onSave={saveTip} onClose={() => setSheet(null)} />}
      {sheet === 'offers' && (
        <Sheet title="Vouchers & Offers" onClose={() => setSheet(null)}>
          <CouponOffers subtotal={bill?.subtotal || 0} appliedCode={appliedCoupon} accentHex={accentHex} onApply={applyCode} onRemove={removeCoupon} />
        </Sheet>
      )}
      {sheet === 'cashback' && (
        <Sheet title={cashbackShown?.title || 'Cashback'} onClose={() => setSheet(null)}>
          <ul className="list-disc pl-5 space-y-1.5 text-[14px] text-slate-700 leading-relaxed">{(cashbackShown?.rules || []).map((r) => <li key={r}>{r}</li>)}</ul>
          {cashbackShown?.terms && <p className="mt-3 text-[13px] text-slate-600 leading-relaxed whitespace-pre-line">{cashbackShown.terms}</p>}
        </Sheet>
      )}

      {/* Item deletion confirmation (same as Cart page) */}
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
              <button
                type="button"
                onClick={async () => {
                  const target = itemToRemove;
                  setItemToRemove(null);
                  try {
                    const prodId = target.productId || target.id;
                    if (prodId) await addToWishlistApi(prodId, target.marketplaceTab || cartTab);
                    toast.success('Moved to wishlist');
                    await removeLine(target);
                  } catch (err) {
                    toast.error(err?.message || 'Could not move to wishlist');
                  }
                }}
                className="w-full h-12 rounded-2xl text-white font-bold text-[14px] flex items-center justify-center gap-2 active:scale-[0.98]"
                style={{ background: accentHex }}
              >
                <Heart size={16} className="fill-white" /> {t('cart.moveToWishlist')}
              </button>
              <button
                type="button"
                onClick={async () => {
                  const target = itemToRemove;
                  setItemToRemove(null);
                  await removeLine(target);
                }}
                className="w-full h-12 rounded-2xl bg-rose-50 text-rose-600 font-bold text-[14px] border border-rose-100 flex items-center justify-center gap-2 active:scale-[0.98]"
              >
                <Trash2 size={16} /> {t('cart.removeFromCart')}
              </button>
              <button type="button" onClick={() => setItemToRemove(null)} className="w-full h-10 text-slate-500 font-semibold text-[13px]">{t('auto.cancel')}</button>
            </div>
          </div>
        </div>
      )}

      {/* Sticky action bar */}
      {!loading && (
        <div className="fixed bottom-0 inset-x-0 z-50 bg-white rounded-t-2xl border-t border-slate-200 px-3 pt-2 pb-[max(8px,var(--safe-bottom))] shadow-[0_-6px_20px_rgba(0,0,0,0.07)]">
          {isShopClosed && !pujaOnly && (
            <p data-testid="checkout-closed-hint" className="max-w-xl mx-auto mb-2 text-[12px] font-bold text-red-600 bg-red-50 border border-red-200 rounded-lg px-2.5 py-1.5 text-center">
              {closedStatus?.message || 'We are closed right now. Orders open again at 6:00 AM.'}
            </p>
          )}
          <div className="max-w-xl mx-auto flex items-center justify-between gap-2.5">
            {pujaOnly ? (
              <>
                <div className="flex-shrink-0">
                  <p className="text-[11px] font-semibold text-slate-500 leading-none">Pay on puja day</p>
                  <p className="text-[19px] font-extrabold text-slate-900 leading-none mt-1">{formatINR(puja.total)}{puja.travelPending ? '+' : ''}</p>
                </div>
                <button
                  type="button"
                  onClick={placePujaOnly}
                  disabled={processing || puja.blocked}
                  data-testid="place-booking"
                  className="ml-auto h-12 px-6 cd-btn text-white text-[14.5px] font-bold inline-flex items-center justify-center gap-1.5 active:scale-95 transition-transform whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed"
                  style={{ background: accentHex }}
                >
                  Place Booking <ArrowRight size={16} />
                </button>
              </>
            ) : currentStep === 2 ? (
              <>
                <Link to={`/categories?flow=${theme.activeFlow}`} data-testid="checkout-continue-shopping" className="flex-1 h-12 px-2 cd-btn border-2 text-[13.5px] font-bold flex items-center justify-center gap-1.5 active:scale-95 whitespace-nowrap bg-white" style={{ borderColor: accentHex, color: accentHex }}>
                  <ArrowLeft size={16} /> Continue Shopping
                </Link>
                <button
                  type="button"
                  onClick={goToPayment}
                  disabled={isShopClosed}
                  className="flex-1 h-12 px-2 cd-btn text-white text-[13.5px] font-bold flex items-center justify-center gap-1.5 active:scale-95 transition-transform whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed"
                  style={{ background: accentHex }}
                >
                  {isShopClosed ? 'Closed Right Now' : <>Proceed to Payment <ArrowRight size={16} /></>}
                </button>
              </>
            ) : (
              <>
                <div className="flex-shrink-0">
                  <p className="text-[11px] font-semibold text-slate-500 leading-none">Total Amount</p>
                  <p className="text-[19px] font-extrabold text-slate-900 leading-none mt-1">{payLabel}</p>
                  {hasPuja && <p className="text-[10.5px] font-bold text-slate-500 leading-none mt-1">+ {formatINR(puja.total)} on puja day</p>}
                </div>
                <button
                  type="button"
                  onClick={placeOrder}
                  disabled={isShopClosed || processing}
                  data-testid="pay-button"
                  className="ml-auto h-12 px-5 cd-btn text-white text-[14.5px] font-bold inline-flex items-center justify-center gap-1.5 active:scale-95 transition-transform whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed"
                  style={{ background: accentHex }}
                >
                  <Lock size={15} /> {isShopClosed ? 'Closed Right Now' : (selectedPayment === 'COD' || bill?.total === 0 ? 'Place Order' : `Pay ${payLabel} Securely`)} {!isShopClosed && <ArrowRight size={16} />}
                </button>
              </>
            )}
          </div>
        </div>
      )}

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
              <button
                type="button"
                onClick={async () => {
                  const target = itemToRemove;
                  setItemToRemove(null);
                  try {
                    const pid = target.productId || target.id;
                    if (pid) await addToWishlistApi(pid, target.marketplaceTab || resolvedShopTab);
                    toast.success('Moved to wishlist');
                  } catch (err) {
                    toast.error(err?.message || 'Could not add to wishlist');
                    return;
                  }
                  await removeLine(target);
                }}
                className="w-full h-12 rounded-2xl text-white font-bold text-[14px] flex items-center justify-center gap-2 active:scale-[0.98]"
                style={{ background: accentHex }}
              >
                <Heart size={16} className="fill-white" /> {t('cart.moveToWishlist')}
              </button>
              <button
                type="button"
                onClick={async () => {
                  const target = itemToRemove;
                  setItemToRemove(null);
                  await removeLine(target);
                }}
                className="w-full h-12 rounded-2xl bg-rose-50 text-rose-600 font-bold text-[14px] border border-rose-100 flex items-center justify-center gap-2 active:scale-[0.98]"
              >
                <Trash2 size={16} /> {t('cart.removeFromCart')}
              </button>
              <button type="button" onClick={() => setItemToRemove(null)} className="w-full h-10 text-slate-500 font-semibold text-[13px]">{t('auto.cancel')}</button>
            </div>
          </div>
        </div>
      )}
    </div>
    </CartDesignProvider>
  );
};

export default Checkout;
