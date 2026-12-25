import { useCallback, useEffect, useState } from 'react';
import { isAuthenticated } from '../../../shared/api/tokenStorage';
import { addStockRequest, getStockRequests, removeStockRequest } from '../services/userApi';

/** The sold-out products this customer asked to be notified about. */
export default function useStockRequests() {
  const [requestedIds, setRequestedIds] = useState([]);
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    if (!isAuthenticated('customer')) return undefined;
    let cancelled = false;
    getStockRequests()
      .then((data) => { if (!cancelled) setRequestedIds(data?.productIds || []); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);

  /** Asks or withdraws. Resolves to the new state; rejects with the server's reason. */
  const toggle = useCallback(async (productId) => {
    const id = String(productId);
    const asking = !requestedIds.includes(id);
    setBusyId(id);
    try {
      if (asking) await addStockRequest(id);
      else await removeStockRequest(id);
      setRequestedIds((ids) => (asking ? [...ids, id] : ids.filter((x) => x !== id)));
      return asking;
    } finally {
      setBusyId(null);
    }
  }, [requestedIds]);

  return { requestedIds, busyId, toggle };
}
