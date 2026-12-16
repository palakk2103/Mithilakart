import { useEffect, useMemo } from 'react';
import usePujaBookingStore from './usePujaBookingStore';

/**
 * Ratings & reviews come from completed bookings that customers reviewed; the server lists them
 * (first name only), and they are loaded once per minute at most.
 */
export const useAllReviews = () => {
  const reviews = usePujaBookingStore((st) => st.reviews);
  useEffect(() => { usePujaBookingStore.getState().loadReviews(); }, []);
  return reviews;
};

/** Map panditId → { avg, count } */
export const usePanditRatings = () => {
  const reviews = useAllReviews();
  return useMemo(() => {
    const map = new Map();
    reviews.forEach((r) => {
      const cur = map.get(r.panditId) || { sum: 0, count: 0 };
      map.set(r.panditId, { sum: cur.sum + r.rating, count: cur.count + 1 });
    });
    const out = {};
    map.forEach((v, k) => { out[k] = { avg: Math.round((v.sum / v.count) * 10) / 10, count: v.count }; });
    return out;
  }, [reviews]);
};

export const usePanditReviews = (panditId) => {
  const reviews = useAllReviews();
  return useMemo(() => reviews.filter((r) => r.panditId === panditId), [reviews, panditId]);
};
