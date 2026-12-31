import { useEffect } from 'react';
import { create } from 'zustand';
import { isAuthenticated } from '../../../shared/api/tokenStorage';
import { addStockRequest, getStockRequests, removeStockRequest } from '../services/userApi';

/** One list for the whole app, so every card and the product page show the same alert state. */
const useStockRequestStore = create(() => ({ requestedIds: [], busyIds: [] }));

const FRESH_FOR_MS = 30000;
let loadedAt = 0;
let loading = null;
let session = 0;

const load = () => {
  if (!isAuthenticated('customer')) return Promise.resolve();
  if (loading) return loading;
  if (Date.now() - loadedAt < FRESH_FOR_MS) return Promise.resolve();
  const mine = session;
  loading = getStockRequests()
    .then((data) => {
      if (mine !== session) return;
      loadedAt = Date.now();
      useStockRequestStore.setState({ requestedIds: data?.productIds || [] });
    })
    .catch(() => {})
    .finally(() => { if (mine === session) loading = null; });
  return loading;
};

// Another customer (or nobody) is signed in now: forget what the last one had asked for.
if (typeof window !== 'undefined') {
  window.addEventListener('customer-auth-changed', () => {
    session += 1;
    loadedAt = 0;
    loading = null;
    if (!isAuthenticated('customer')) useStockRequestStore.setState({ requestedIds: [], busyIds: [] });
    else load();
  });
}

/** Turns the alert on or off. Resolves to true (now on), false (now off) or null (a tap is already being saved). */
const toggle = async (productId) => {
  const id = String(productId);
  if (useStockRequestStore.getState().busyIds.includes(id)) return null;
  useStockRequestStore.setState((s) => ({ busyIds: [...s.busyIds, id] }));
  try {
    await load();
    const turnOn = !useStockRequestStore.getState().requestedIds.includes(id);
    if (turnOn) await addStockRequest(id);
    else await removeStockRequest(id);
    useStockRequestStore.setState((s) => ({
      requestedIds: turnOn ? [...s.requestedIds.filter((x) => x !== id), id] : s.requestedIds.filter((x) => x !== id),
    }));
    return turnOn;
  } finally {
    useStockRequestStore.setState((s) => ({ busyIds: s.busyIds.filter((x) => x !== id) }));
  }
};

/** The sold-out products this customer wants to be told about. */
export default function useStockRequests() {
  const requestedIds = useStockRequestStore((s) => s.requestedIds);
  const busyIds = useStockRequestStore((s) => s.busyIds);
  useEffect(() => { load(); }, []);
  return { requestedIds, busyIds, toggle };
}
