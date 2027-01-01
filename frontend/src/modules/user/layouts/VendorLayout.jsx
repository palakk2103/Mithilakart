import React, { useState, useEffect, useRef, useMemo, useCallback, Suspense } from 'react';
import PageLoader from '../../../shared/components/PageLoader';
import { Link, Outlet, useLocation as useRouterLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ShoppingCart,
  User,
  Home as HomeIcon,
  LayoutGrid,
  ChevronRight,
  X,
} from 'lucide-react';

import lazyWithRetry from '../../../shared/utils/lazyWithRetry';
const MainSidebar = lazyWithRetry(() => import('../components/common/MainSidebar'));
const YouPopup = lazyWithRetry(() => import('../components/common/YouPopup'));
const Footer = lazyWithRetry(() => import('../../../shared/components/Footer'));
import HeaderTop from '../components/common/HeaderTop';
import DesktopHeader from '../components/common/DesktopHeader';
import HeaderTabs from '../components/common/HeaderTabs';
import FlashBanner from '../components/common/FlashBanner';
import ShopClosedGate from '../components/vendor/ShopClosedGate';
import { closedBrowseTab } from '../utils/shopGate';
import SearchBar from '../components/common/SearchBar';
import CategoryNavbar from '../components/common/CategoryNavbar';
import LanguageSelector from '../components/common/LanguageSelector';
import { isAuthenticated as isCustomerAuthenticated } from '../../../shared/api/tokenStorage';
import { getCachedYouPopupItems, fetchYouPopupItems } from '../../../config/youPopup';
import useAccountStore from '../../../store/useAccountStore';
import useVendorStore from '../../../store/useVendorStore';
import { fetchCartItems } from '../utils/cartUtils';
import { useTranslation } from 'react-i18next';
import { tName } from '../../../shared/utils/translateName';
import { usePublicConfig } from '../../../shared/config/publicConfig';
import { parsePrice, formatPrice } from '../../../shared/utils/priceFormatter';
import { useLocation as useLiveLocation } from '../../../shared/context/LocationContext';
import { useHydrateAddresses, getDisplayAddress, findSelectedAddress } from '../../../shared/hooks/useDeliverToAddress';
import { isPurohitPagePath } from '../../../features/purohit/navigation';
import usePujaBookingStore from '../../../features/purohit/usePujaBookingStore';

const getMithilakartHeaderBg = (category) => {
  switch (category) {
    case 'Beauty':
      return 'bg-[#F9A8D4]'; // Soft Rose Pink
    case 'Gifting':
      return 'bg-[#D8B4FE]'; // Soft Purple
    case 'Electronics':
      return 'bg-[#93C5FD]'; // Soft Blue
    case 'Jewellery':
      return 'bg-[#FDBA74]'; // Soft Orange/Peach
    case 'Toys':
      return 'bg-[#99F6E4]'; // Soft Teal
    case 'Stationery':
      return 'bg-[#C7D2FE]'; // Soft Indigo
    case 'Fashion':
      return 'bg-[color:var(--mk-primary,#65B842)]'; // Keep Default Vibrant Green
    case 'Electrical':
      return 'bg-[#FEF08A]'; // Soft Yellow
    case 'You Buy':
    default:
      return 'bg-[color:var(--mk-primary,#65B842)]'; // Default Vibrant Green
  }
};

const VendorLayout = () => {
  const { t } = useTranslation();
  const location = useRouterLocation();
  const navigate = useNavigate();
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  // Items of each tab's cart, keyed by tab, so switching tabs shows that tab's own count at once.
  const [cartByTab, setCartByTab] = useState({});
  const [scrolled, setScrolled] = useState(false);
  const [isFloatingCartDismissed, setIsFloatingCartDismissed] = useState(false);
  const [isYouOpen, setIsYouOpen] = useState(false);
  const [customerLoggedIn, setCustomerLoggedIn] = useState(() => isCustomerAuthenticated('customer'));
  useEffect(() => {
    const sync = () => {
      const loggedIn = isCustomerAuthenticated('customer');
      setCustomerLoggedIn(loggedIn);
      // Nothing of the previous shopper's cart may linger on screen after a logout.
      if (!loggedIn) setCartByTab({});
    };
    window.addEventListener('customer-auth-changed', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('customer-auth-changed', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);
  const [youItems, setYouItems] = useState(() => getCachedYouPopupItems());
  const [navHeight, setNavHeight] = useState(56);
  const youBtnRef = useRef(null);
  const bottomNavRef = useRef(null);
  // The bottom nav's real height differs per device (gesture-bar inset, font scale, APK webview),
  // so anything floating above it follows the measured height instead of a fixed number.
  const navObserverRef = useRef(null);
  const setBottomNav = useCallback((el) => {
    bottomNavRef.current = el;
    navObserverRef.current?.disconnect();
    navObserverRef.current = null;
    if (!el) return;
    setNavHeight(el.offsetHeight);
    if (typeof ResizeObserver === 'undefined') return;
    navObserverRef.current = new ResizeObserver(() => setNavHeight(el.offsetHeight));
    // border-box: the safe-area padding is part of the height we care about.
    navObserverRef.current.observe(el, { box: 'border-box' });
  }, []);
  const closeYou = useCallback(() => setIsYouOpen(false), []);
  useEffect(() => {
    let alive = true;
    fetchYouPopupItems().then((items) => { if (alive) setYouItems(items); });
    return () => { alive = false; };
  }, []);
  const toggleYou = () => {
    if (isYouOpen) { setIsYouOpen(false); return; }
    if (bottomNavRef.current) setNavHeight(bottomNavRef.current.offsetHeight);
    setIsYouOpen(true);
    // Refreshes only if the cached config is older than 30s.
    fetchYouPopupItems().then(setYouItems);
  };
  const { savedAddresses, selectedAddressId, deliveryMode, isDarkMode } = useAccountStore();
  const activeFlow = useVendorStore((state) => state.activeFlow);
  const setActiveFlow = useVendorStore((state) => state.setActiveFlow);
  const selectedCategory = useVendorStore((state) => state.selectedCategory);
  const setSelectedCategory = useVendorStore((state) => state.setSelectedCategory);
  const fetchStandardNav = useVendorStore((state) => state.fetchStandardNav);
  const { location: liveLocation, setPromptOpen } = useLiveLocation();
  useHydrateAddresses();
  const deliverTo = useMemo(() => {
    return getDisplayAddress({ savedAddresses, selectedAddressId, liveLocation, deliveryMode });
  }, [savedAddresses, selectedAddressId, deliveryMode, liveLocation?.latitude, liveLocation?.longitude, liveLocation?.city, liveLocation?.shortLabel]);
  const selectedAddress = findSelectedAddress(savedAddresses, selectedAddressId);

  const effectiveFlow = useMemo(() => {
    if (location.pathname.includes('/quick-shop')) return 'quickshop';
    if (location.pathname.includes('/fresh-grocery')) return 'freshgrocery';
    if (location.pathname.includes('/mithilak')) return 'mithilak';
    if (location.pathname === '/home' || location.pathname === '/' || location.pathname.startsWith('/c/')) return 'mithilakart';
    return activeFlow || 'mithilakart';
  }, [location.pathname, activeFlow]);

  // Active bottom-nav colour: always the current tab's theme (admin Tab Themes).
  const navActiveText = effectiveFlow === 'mithilak'
    ? 'text-[color:var(--ml-primary,#207C8A)]'
    : effectiveFlow === 'freshgrocery'
      ? 'text-[color:var(--fg-primary,#D9A21B)]'
      : effectiveFlow === 'quickshop'
        ? 'text-[color:var(--qs-primary,#F26522)]'
        : 'text-[color:var(--mk-primary,#65B842)]';
  const cartPillBg = effectiveFlow === 'mithilak'
    ? 'bg-gradient-to-r from-[color:var(--ml-primary,#207C8A)] to-[color:var(--ml-dark,#144F58)]'
    : effectiveFlow === 'freshgrocery'
      ? 'bg-gradient-to-r from-[color:var(--fg-primary,#D9A21B)] to-[color:var(--fg-dark,#a96f0b)]'
      : effectiveFlow === 'quickshop'
        ? 'bg-gradient-to-r from-[color:var(--qs-primary,#F26522)] to-[color:var(--qs-dark,#d45014)]'
        : 'bg-gradient-to-r from-[color:var(--mk-primary,#65B842)] to-[color:var(--mk-dark,#3E5A44)]';

  // Toasts and other app-wide accents read the active tab colour from here.
  useEffect(() => {
    const v = { mithilak: '--ml-primary', freshgrocery: '--fg-primary', quickshop: '--qs-primary' }[effectiveFlow] || '--mk-primary';
    document.documentElement.style.setProperty('--active-primary', `var(${v})`);
  }, [effectiveFlow]);

  const cartBadgeBg = effectiveFlow === 'mithilak' 
    ? 'bg-[color:var(--ml-primary,#207C8A)]' 
    : effectiveFlow === 'freshgrocery' 
      ? 'bg-[color:var(--fg-primary,#D9A21B)]' 
      : effectiveFlow === 'quickshop' 
        ? 'bg-[color:var(--qs-primary,#F26522)]' 
        : 'bg-[color:var(--mk-primary,#65B842)]';

  /* ── Cart listener ── each tab has its own cart; load the active tab's ── */
  const cartTab = effectiveFlow === 'mithilak' ? 'mithilak'
    : effectiveFlow === 'freshgrocery' ? 'groceries_fresh'
      : effectiveFlow === 'quickshop' ? 'quick_shop' : 'mithilakart';
  const { shopStatus } = usePublicConfig();
  const isActiveTabClosed = shopStatus?.[cartTab]?.open === false;
  // Outside shop hours the closed section's browse pages are replaced by the "Closed for the day" screen.
  const closedTab = closedBrowseTab({ pathname: location.pathname, search: location.search, state: location.state, activeFlow, shopStatus });
  const closedGateStatus = closedTab ? shopStatus[closedTab] : null;
  useEffect(() => {
    // There is no guest cart: logged out means nothing to count (the sync handler above clears it).
    if (!customerLoggedIn) return undefined;
    let active = true;
    let retryTimer = null;
    let lastRun = 0;
    const updateCart = async (canRetry = true) => {
      lastRun = Date.now();
      // One request for both the badge count and the items.
      const { cart, failed } = await fetchCartItems(cartTab);
      // Ignore a response that arrives after the shopper left this tab / logged out.
      if (!active) return;
      if (failed) {
        // A hiccup or a rate-limit must not flash "0" over a real cart: keep what we last
        // knew for this tab and try once more shortly.
        if (canRetry) {
          clearTimeout(retryTimer);
          retryTimer = setTimeout(() => updateCart(false), 4000);
        }
        return;
      }
      setCartByTab((prev) => ({
        ...prev,
        [cartTab]: (cart?.items || []).map((item) => ({
          ...item,
          cartId: item.itemKey || item.id,
          qty: item.quantity,
        })),
      }));
    };
    const onCartUpdated = () => { updateCart(); };
    // Another tab or device may have changed the cart while this page sat in the background.
    const onVisible = () => {
      if (document.visibilityState === 'visible' && Date.now() - lastRun > 20000) updateCart();
    };
    updateCart();
    window.addEventListener('cartUpdated', onCartUpdated);
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);
    return () => {
      active = false;
      clearTimeout(retryTimer);
      window.removeEventListener('cartUpdated', onCartUpdated);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
    };
  }, [cartTab, customerLoggedIn]);
  const cartItems = (customerLoggedIn && cartByTab[cartTab]) || [];
  // Puja bookings waiting in the Mithilak cart count with its products on the icon and "View Cart" bar.
  const pujaCart = usePujaBookingStore((st) => st.cart);
  const pujaInCart = cartTab === 'mithilak' ? pujaCart : [];

  useEffect(() => {
    fetchStandardNav();
  }, [fetchStandardNav]);

  useEffect(() => {
    if (effectiveFlow !== activeFlow) {
      setActiveFlow(effectiveFlow);
    }
  }, [effectiveFlow, activeFlow, setActiveFlow]);

  const mobileHeaderRef = useRef(null);
  const desktopHeaderRef = useRef(null);

  /* ── Dynamic Header Height Observer ── */
  useEffect(() => {
    const updateHeaderHeights = () => {
      if (mobileHeaderRef.current) {
        const h = mobileHeaderRef.current.offsetHeight;
        document.documentElement.style.setProperty('--mobile-header-height', `${h}px`);
      }
      if (desktopHeaderRef.current) {
        const h = desktopHeaderRef.current.offsetHeight;
        document.documentElement.style.setProperty('--desktop-header-height', `${h}px`);
      }
    };

    updateHeaderHeights();
    const timer = setTimeout(updateHeaderHeights, 60);

    let ro;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(updateHeaderHeights);
      if (mobileHeaderRef.current) ro.observe(mobileHeaderRef.current);
      if (desktopHeaderRef.current) ro.observe(desktopHeaderRef.current);
    }

    window.addEventListener('resize', updateHeaderHeights);
    return () => {
      clearTimeout(timer);
      if (ro) ro.disconnect();
      window.removeEventListener('resize', updateHeaderHeights);
    };
  }, [location.pathname, effectiveFlow, selectedCategory, deliverTo?.label]);

  /* ── Scroll shadow listener ── */
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const isImmersivePage =
    location.pathname.includes('categories') ||
    location.pathname.includes('category-products') ||
    location.pathname.includes('product-detail') ||
    location.pathname.includes('continue-shopping') ||
    location.pathname.includes('all-offers') ||
    location.pathname.includes('/section/') ||
    location.pathname.includes('cart') ||
    location.pathname.includes('/profile') ||
    location.pathname.includes('/deals') ||
    location.pathname.includes('/search') ||
    location.pathname.includes('/category') ||
    location.pathname.includes('wishlist');

  const isDualScrollPage = !closedTab && (
    location.pathname === '/categories' || 
    location.pathname === '/vendor/categories' ||
    location.pathname.includes('/category'));

  const isProfileMainPage = location.pathname === '/profile' || location.pathname === '/vendor/profile';
  // Purohit & Ritual Services pages have their own back bar, so the site header is hidden there
  // (bottom navigation stays).
  // While the closed screen is up, the tab switcher (header) and bottom navigation stay, so the shopper can leave.
  const hideHeader = !closedTab && (isImmersivePage || isPurohitPagePath(location.pathname));
  const hideFooter = !closedTab && isImmersivePage && !location.pathname.includes('all-offers') && !location.pathname.includes('/section/') && !isProfileMainPage;

  const isCartOrCheckoutPage = location.pathname.includes('/mithilak/puja-book/') || 
    location.pathname.includes('/cart') || 
    location.pathname.includes('/checkout') || 
    location.pathname.includes('/order-summary') || 
    location.pathname.includes('wishlist') || 
    location.pathname.includes('/profile') ||
    location.pathname.includes('/wallet') ||
    location.pathname.includes('/orders') ||
    location.pathname.includes('/order-detail') ||
    location.pathname.includes('/help-center');

  // `cartItems` is already this tab's cart (the server returns one tab's cart per request).
  const currentTabCartItems = cartItems;
  const cartTotalItems = currentTabCartItems.reduce((acc, item) => acc + (item.qty || 1), 0) + pujaInCart.length;
  
  // Reset dismissed state when total items in the cart change
  useEffect(() => {
    setIsFloatingCartDismissed(false);
  }, [cartTotalItems]);

  const cartTotalPrice = currentTabCartItems.reduce((acc, item) => {
    return acc + parsePrice(item.price) * parsePrice(item.qty || 1);
  }, 0) + pujaInCart.reduce((acc, item) => acc + (Number(item.totals?.total) || 0), 0);
  const isDarkHeader = (
    effectiveFlow === 'mithilak' || 
    effectiveFlow === 'quickshop' || 
    (effectiveFlow === 'mithilakart' && (selectedCategory === 'You Buy' || selectedCategory === 'Home' || !selectedCategory))
  );

  const isMithilakartFlow = effectiveFlow === 'mithilakart';

  return (
    <div className={`${isDualScrollPage ? 'h-screen h-[100dvh] max-h-[100dvh] overflow-hidden' : 'min-h-screen'} pb-[var(--safe-bottom)] flex flex-col transition-colors duration-300 text-primary-dark relative ${
      effectiveFlow === 'mithilak'
        ? 'bg-[#F5F9FA]'
        : effectiveFlow === 'freshgrocery'
          ? 'bg-[#FFF8EE]'
          : effectiveFlow === 'quickshop'
            ? 'bg-white'
            : 'bg-[#F6F8F3]'
    }`}>
      {/* Global Repeating Mithila Art Page Background Texture */}
      {location.pathname !== '/product-detail' && location.pathname !== '/vendor/product-detail' && (
        <div 
          className="fixed inset-0 pointer-events-none z-0 bg-repeat opacity-[0.012] select-none"
          style={{
            backgroundImage: "url('/Screenshot 2026-07-17 130906.png')",
            backgroundSize: '360px',
          }}
        />
      )}

      {/* Drawer Sidebar */}
      {isDrawerOpen && (
        <Suspense fallback={null}>
          <MainSidebar isOpen={isDrawerOpen} onClose={() => setIsDrawerOpen(false)} />
        </Suspense>
      )}

      {/* Desktop Header */}
      {!hideHeader && (
        <DesktopHeader
          ref={desktopHeaderRef}
          effectiveFlow={effectiveFlow}
          deliverTo={deliverTo}
          onLocationClick={() => setPromptOpen(true)}
          cartTotalItems={cartTotalItems}
          cartTotalPrice={cartTotalPrice}
          cartBadgeBg={cartBadgeBg}
          searchLocked={!!closedTab}
        />
      )}

      {/* Sticky Header */}
      {!hideHeader && (
        <motion.header
          ref={mobileHeaderRef}
          data-sticky-stack
          animate={{
            boxShadow: scrolled
              ? '0 2px 12px rgba(0,0,0,0.08)'
              : '0 1px 0px rgba(0,0,0,0.02)',
          }}
          transition={{ duration: 0.22 }}
          className={`md:hidden sticky top-0 z-50 pb-3 ${(location.pathname === '/home' || location.pathname === '/' || location.pathname === '/quick-shop' || location.pathname === '/fresh-grocery' || location.pathname === '/mithilak') ? 'mb-1.5' : 'mb-4'} rounded-b-[24px] transition-colors duration-300 ${
            effectiveFlow === 'mithilak'
              ? 'bg-[color:var(--ml-primary,#207C8A)]'
              : effectiveFlow === 'freshgrocery'
                ? 'bg-[color:var(--fg-primary,#D9A21B)]'
                : effectiveFlow === 'quickshop'
                  ? 'bg-[color:var(--qs-primary,#F26522)]'
                  : 'bg-[color:var(--mk-primary,#65B842)]'
          }`}
        >


          {/* Restored HeaderTabs as requested */}
          <HeaderTabs />

          {/* Row 3 : Search + QR */}
          {/* Browsing is locked while the section is closed, so its search is too. */}
          <div inert={closedTab ? true : undefined} className={closedTab ? 'opacity-60' : ''} data-testid="header-search-wrap">
            <SearchBar selectedAddress={selectedAddress} deliverTo={deliverTo} onLocationClick={() => setPromptOpen(true)} />
          </div>
        </motion.header>
      )}

      {/* SaleBanner is now rendered inside Home.jsx or specifically based on visibility store */}

      {/* Main Content Area */}
      <div className={`flex-1 flex flex-col bg-transparent relative z-10 ${isDualScrollPage ? 'overflow-hidden h-full min-h-0' : ''}`}>
        <div className={`flex-1 flex min-h-0 ${isDualScrollPage ? 'overflow-hidden h-full' : ''}`}>
          <div className={`w-full max-w-[1600px] mx-auto px-0 md:px-8 xl:px-12 flex h-full min-h-0 ${isDualScrollPage ? 'overflow-hidden' : ''}`}>
            <main className={`flex-1 min-w-0 min-h-0 flex flex-col pb-0 ${isDualScrollPage ? 'overflow-hidden h-full' : ''}`}>
              <FlashBanner />
              <Suspense fallback={<PageLoader />}>
                {closedGateStatus ? <ShopClosedGate status={closedGateStatus} /> : <Outlet />}
              </Suspense>
            </main>
          </div>
        </div>
        {!hideFooter && location.pathname !== '/profile' && (
          <Suspense fallback={null}>
            <Footer />
          </Suspense>
        )}
      </div>

      {/* Mobile-First Bottom Navbar (Fixed) */}
      {!hideFooter && (
        <nav ref={setBottomNav} className="md:hidden fixed bottom-0 left-0 right-0 border-t px-6 pt-2 pb-[max(10px,var(--safe-bottom))] flex justify-between items-center z-[60] bg-[#FFF8EE] border-[#EADCC9]/55 text-[#3F2A20] shadow-[0_-2px_10px_rgba(63,42,32,0.05)]">
        <Link 
          to={effectiveFlow === 'mithilak' ? "/mithilak" : effectiveFlow === 'freshgrocery' ? "/fresh-grocery" : effectiveFlow === 'quickshop' ? "/quick-shop" : "/home"} 
          className={`flex flex-col items-center transition-transform active:scale-90 ${
            location.pathname === '/home' || location.pathname === '/quick-shop' || location.pathname === '/mithilak' || location.pathname === '/fresh-grocery'
              ? navActiveText
              : 'text-[#3F2A20]/80'
          }`}
        >
          <HomeIcon size={22} strokeWidth={2.2} />
          <span className={`text-[10px] ${location.pathname === '/home' || location.pathname === '/quick-shop' || location.pathname === '/mithilak' || location.pathname === '/fresh-grocery' ? 'font-black' : 'font-semibold'}`}>{t('nav.home', { defaultValue: 'Home' })}</span>
        </Link>
        <Link 
          to={`/categories?flow=${effectiveFlow}`}
          className={`flex flex-col items-center transition-transform active:scale-90 ${
            location.pathname === '/categories' 
              ? navActiveText
              : 'text-[#3F2A20]/80'
          }`}
        >
          <LayoutGrid size={22} strokeWidth={2.2} />
          <span className={`text-[10px] ${location.pathname === '/categories' ? 'font-black' : 'font-semibold'}`}>{t('nav.categories', { defaultValue: 'Categories' })}</span>
        </Link>
        <Link 
          to="/cart" 
          className={`flex flex-col items-center transition-transform active:scale-90 ${
            location.pathname === '/cart' 
              ? navActiveText
              : 'text-[#3F2A20]/80'
          }`}
        >
          <div className="relative">
            <ShoppingCart size={22} strokeWidth={2.2} />
            {customerLoggedIn && cartTotalItems > 0 && (
              <span
                data-testid="cart-count-badge"
                className={`absolute -top-2 -right-2.5 min-w-[16px] h-4 flex items-center justify-center text-[9px] leading-none font-black px-1 rounded-full ${cartBadgeBg} text-white border-[1.5px] border-[#FFF8EE] shadow-sm`}
              >
                {cartTotalItems > 99 ? '99+' : cartTotalItems}
              </span>
            )}
          </div>
          <span className={`text-[10px] ${location.pathname === '/cart' ? 'font-black' : 'font-semibold'}`}>{t('nav.cart', { defaultValue: 'Cart' })}</span>
        </Link>
        <button
          type="button"
          ref={youBtnRef}
          data-testid="bottom-nav-you"
          aria-haspopup="menu"
          aria-expanded={isYouOpen}
          onClick={toggleYou}
          className={`flex flex-col items-center transition-transform active:scale-90 ${
            isYouOpen || location.pathname === '/profile'
              ? navActiveText
              : 'text-[#3F2A20]/80'
          }`}
        >
          <User size={22} strokeWidth={2.2} />
          <span className={`text-[10px] ${isYouOpen || location.pathname === '/profile' ? 'font-black' : 'font-semibold'}`}>{t('nav.you', { defaultValue: 'Account' })}</span>
        </button>
      </nav>
      )}
      {!hideFooter && isYouOpen && (
        <Suspense fallback={null}>
          <YouPopup items={youItems} onClose={closeYou} anchorRef={youBtnRef} bottom={navHeight} loggedIn={customerLoggedIn} />
        </Suspense>
      )}

      {/* Floating Cart Pill (Shows on all pages when cart has items, except cart/checkout page, when You menu is open, or when closed) */}
      {!isCartOrCheckoutPage && !isActiveTabClosed && !isYouOpen && cartTotalItems > 0 && !isFloatingCartDismissed && (
        <div 
          onClick={() => navigate('/vendor/cart')}
          style={{ '--float-bottom': hideFooter ? 'max(calc(var(--safe-bottom) + 20px), calc(var(--page-bar, 0px) + 10px))' : `${navHeight + 12}px` }}
          className={`fixed bottom-[var(--float-bottom)] left-4 right-4 md:bottom-8 md:right-8 md:left-auto md:w-[380px] md:px-6 md:py-4 md:rounded-2xl z-[1000] rounded-2xl px-5 py-3.5 flex items-center justify-between shadow-[0_8px_30px_rgba(0,0,0,0.15)] text-white cursor-pointer active:scale-[0.98] transition-all duration-300 animate-in slide-in-from-bottom-6 hover:brightness-110 ${cartPillBg}`}
          data-testid="floating-cart"
        >
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center">
              <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
              </svg>
            </div>
            <div>
              <p className="text-[13.5px] font-black leading-none">
                {cartTotalItems} {cartTotalItems === 1 ? t('cart.item') : t('cart.items')}
              </p>
              <p className="text-[11.5px] font-bold text-white/85 mt-0.5">
                {formatPrice(cartTotalPrice)}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className={`flex items-center gap-1 px-3.5 py-2 rounded-xl text-[11px] font-black uppercase tracking-wider transition-colors duration-300 bg-white ${navActiveText}`}>
              <span>{t('nav.viewCart')}</span>
              <ChevronRight size={13} strokeWidth={3} />
            </div>
            <button
              onClick={(e) => {
                e.stopPropagation();
                setIsFloatingCartDismissed(true);
              }}
              className="p-1 rounded-full hover:bg-white/20 active:scale-90 transition-all text-white/80 hover:text-white"
              aria-label={t('auto.dismissCartNotification')}
            >
              <X size={18} strokeWidth={2.5} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default VendorLayout;
