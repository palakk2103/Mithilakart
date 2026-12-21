import { useCallback, useEffect, useState } from 'react';
import { getSavedForLater } from '../services/userApi';
import { isAuthenticated as checkAuth } from '../../../shared/api/tokenStorage';

export const SAVED_TAB_KEYS = ['mithilakart', 'mithilak', 'groceries_fresh', 'quick_shop'];
export const SAVED_TAB_LABEL = { mithilakart: 'Mithilakart', mithilak: 'Mithilak', groceries_fresh: 'Fresh & Groceries', quick_shop: 'Quick Shop' };
export const SAVED_TAB_FLOW = { mithilakart: 'mithilakart', mithilak: 'mithilak', groceries_fresh: 'freshgrocery', quick_shop: 'quickshop' };

const EVENT = 'savedForLaterUpdated';
/** Tells every Saved for Later list on screen (cart rail, page) to reload. */
export const notifySavedChanged = () => window.dispatchEvent(new Event(EVENT));

/** The shopper's saved-for-later list (all tabs) + counts per tab; reloads on `savedForLaterUpdated`. */
export const useSavedForLater = () => {
  const [state, setState] = useState({ items: [], counts: {}, status: 'loading' });
  const load = useCallback(async () => {
    await Promise.resolve(); // never set state synchronously inside the effect that calls this
    if (!checkAuth('customer')) { setState({ items: [], counts: {}, status: 'ready' }); return; }
    try {
      const data = await getSavedForLater();
      setState({ items: Array.isArray(data?.items) ? data.items : [], counts: data?.counts || {}, status: 'ready' });
    } catch {
      setState((s) => ({ ...s, status: s.items.length ? 'ready' : 'error' }));
    }
  }, []);
  useEffect(() => {
    load();
    window.addEventListener(EVENT, load);
    window.addEventListener('customer-auth-changed', load);
    return () => { window.removeEventListener(EVENT, load); window.removeEventListener('customer-auth-changed', load); };
  }, [load]);
  return { ...state, reload: load };
};
