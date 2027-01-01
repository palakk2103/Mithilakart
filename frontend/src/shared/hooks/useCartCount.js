import { useEffect, useState } from 'react';
import { isAuthenticated } from '../api/tokenStorage';
import { fetchCartItems } from '../../modules/user/utils/cartUtils';
import useTabTheme from './useTabTheme';
import usePujaBookingStore from '../../features/purohit/usePujaBookingStore';

// Store flow -> the cart (marketplace tab) that section owns.
const FLOW_TO_CART_TAB = {
  mithilakart: 'mithilakart',
  mithilak: 'mithilak',
  quickshop: 'quick_shop',
  freshgrocery: 'groceries_fresh',
};

/**
 * Item count of the CURRENT section's cart (Mithilakart, Mithilak, Quick Shop and
 * Fresh & Groceries each have their own cart), for any header cart icon.
 * Pass `tab` to pin a specific cart instead of following the active section.
 * Stays in sync with add/remove (`cartUpdated`), coming back to the tab and a section switch.
 * Returns 0 when logged out (there is no guest cart), except for puja bookings waiting in the
 * Mithilak cart, which are kept on this device.
 */
const useCartCount = (tab) => {
  const { activeFlow } = useTabTheme();
  const cartTab = tab || FLOW_TO_CART_TAB[activeFlow] || 'mithilakart';
  const [loggedIn, setLoggedIn] = useState(() => isAuthenticated('customer'));
  const [state, setState] = useState({ tab: cartTab, count: 0 });
  const pujaCount = usePujaBookingStore((st) => st.cart.length);
  const puja = cartTab === 'mithilak' ? pujaCount : 0;

  useEffect(() => {
    const sync = () => setLoggedIn(isAuthenticated('customer'));
    window.addEventListener('customer-auth-changed', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('customer-auth-changed', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  useEffect(() => {
    if (!loggedIn) return undefined;
    let alive = true;
    let retry = null;
    const load = async (canRetry = true) => {
      const { items, failed } = await fetchCartItems(cartTab);
      if (!alive) return;
      if (failed) {
        // Keep the last known number rather than flashing 0 over a real cart.
        if (canRetry) { clearTimeout(retry); retry = setTimeout(() => load(false), 4000); }
        return;
      }
      setState({ tab: cartTab, count: items.reduce((n, i) => n + (i.qty || 1), 0) });
    };
    const onUpdate = () => { load(); };
    const onVisible = () => { if (document.visibilityState === 'visible') load(); };
    load();
    window.addEventListener('cartUpdated', onUpdate);
    window.addEventListener('focus', onVisible);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      alive = false;
      clearTimeout(retry);
      window.removeEventListener('cartUpdated', onUpdate);
      window.removeEventListener('focus', onVisible);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [cartTab, loggedIn]);

  // A count from another section's cart must never show while this one loads.
  if (!loggedIn) return puja;
  return (state.tab === cartTab ? state.count : 0) + puja;
};

export default useCartCount;
