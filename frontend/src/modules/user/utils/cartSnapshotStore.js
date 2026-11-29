import { useEffect, useState } from 'react';
import { isAuthenticated } from '../../../shared/api/tokenStorage';
import { fetchCartItems, getMarketplaceTab } from './cartUtils';

/*
 * Shared live cart snapshot per marketplace tab so every product card's
 * Add / - qty + control stays synchronized without firing one request per card.
 */
const snapshots = new Map(); // tab -> { items, promise }
const listeners = new Set();

export const loadCartSnapshot = (tab, force = false) => {
  const current = snapshots.get(tab);
  if (current && !force) return current.promise;
  const promise = fetchCartItems(tab)
    .then(({ items }) => {
      snapshots.set(tab, { items, promise });
      listeners.forEach((fn) => fn());
      return items;
    })
    .catch(() => current?.items || []);
  snapshots.set(tab, { items: current?.items || [], promise });
  return promise;
};

if (typeof window !== 'undefined') {
  window.addEventListener('cartUpdated', () => {
    [...snapshots.keys()].forEach((tab) => loadCartSnapshot(tab, true));
  });
}

export const matchesCartProduct = (item, product) => {
  if (!item || !product) return false;
  if (product.listingId && item.listingId) {
    return String(item.listingId) === String(product.listingId);
  }
  const prodId = product.productId || product._id || product.id;
  return Boolean(prodId) && String(item.productId || item.id) === String(prodId);
};

export const useCartItemEntry = (product, tabOverride = null) => {
  const tab = tabOverride || product?.marketplaceTab || getMarketplaceTab();
  const loggedIn = isAuthenticated('customer');
  const [, rerender] = useState(0);

  useEffect(() => {
    if (!loggedIn) return undefined;
    const fn = () => rerender((n) => n + 1);
    listeners.add(fn);
    loadCartSnapshot(tab);
    return () => {
      listeners.delete(fn);
    };
  }, [tab, loggedIn]);

  const item = loggedIn ? (snapshots.get(tab)?.items || []).find((i) => matchesCartProduct(i, product)) : null;
  const qty = item ? Number(item.qty || item.quantity || 1) : 0;
  return { tab, loggedIn, item, qty };
};
