import { useCallback, useEffect, useState } from 'react';
import { isAuthenticated } from '../../../shared/api/tokenStorage';
import { addStockRequest, getStockRequests } from '../services/userApi';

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

  /** Tells the seller. Once sent it stays sent; rejects with the server's reason. */
  const request = useCallback(async (productId) => {
    const id = String(productId);
    setBusyId(id);
    try {
      await addStockRequest(id);
      setRequestedIds((ids) => (ids.includes(id) ? ids : [...ids, id]));
    } finally {
      setBusyId(null);
    }
  }, []);

  return { requestedIds, busyId, request };
}
