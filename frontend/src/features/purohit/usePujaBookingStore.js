import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import toast from 'react-hot-toast';
import { isSlotTaken } from './booking';
import { purohitApi } from './purohitApi';
import { isAuthenticated } from '../../shared/api/tokenStorage';

/**
 * Puja cart + bookings.
 *
 * - cart:     configured bookings the customer added ("service items"); kept in this browser until checkout.
 * - holds:    temporary slot holds while checking out (expire after N minutes); this browser's own guard —
 *             the server is what really stops two customers taking the same slot, when the order is placed.
 * - refs:     [{ id, token }] for every booking placed from this browser. The token is what lets a guest
 *             (no login) open and change their booking; logged-in customers also get their account's bookings.
 * - bookings: the customer's bookings, loaded from the server (`loadBookings`).
 * - busy:     slots other customers already hold (no personal data), loaded from the server (`loadBusy`).
 * - reviews:  public reviews, loaded from the server (`loadReviews`).
 * - adminBookings: every booking, for the admin page (`loadAdminBookings`).
 */

export const PUJA_BOOKING_KEY = 'mk_puja_bookings_v1';
const now = () => Date.now();
const newId = (p) => `${p}_${now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
// The API client rejects with an Error carrying the server's message, code, details and HTTP status.
const apiError = (e) => ({ message: e?.message, code: e?.code, details: Array.isArray(e?.details) ? e.details : [] });
const errMsg = (e) => e?.message || 'Something went wrong';
const STALE_MS = 30 * 1000;

const swap = (list, next) => (list.some((b) => b.id === next.id) ? list.map((b) => (b.id === next.id ? next : b)) : [next, ...list]);

const usePujaBookingStore = create(
  persist(
    (set, get) => {
      const tokenOf = (id) => get().refs.find((r) => r.id === id)?.token || '';
      // Run a customer action on one booking; the server answers with the updated booking.
      const act = async (call) => {
        try {
          const booking = await call();
          set((st) => ({ bookings: swap(st.bookings, booking) }));
          get().loadBusy({ force: true });
          return true;
        } catch (e) {
          toast.error(errMsg(e));
          return false;
        }
      };

      return {
        cart: [],
        holds: [],
        refs: [],
        bookings: [],
        bookingsLoadedAt: 0,
        busy: [],
        busyLoadedAt: 0,
        reviews: [],
        reviewsLoadedAt: 0,
        adminBookings: [],

        /* ------------------------------ cart ------------------------------ */
        /** item: { serviceId, panditId, ritualId, panditName, ritualName, price, form, totals } */
        addToCart: (item) => {
          const id = newId('cart');
          set((st) => ({ cart: [...st.cart, { ...item, id, addedAt: now() }] }));
          return id;
        },
        updateCartItem: (id, patch) => set((st) => ({ cart: st.cart.map((x) => (x.id === id ? { ...x, ...patch } : x)) })),
        removeFromCart: (id) => set((st) => ({ cart: st.cart.filter((x) => x.id !== id), holds: st.holds.filter((h) => h.cartId !== id) })),
        clearCart: () => set({ cart: [], holds: [] }),

        /* ------------------------------ loading ------------------------------ */
        loadBusy: async ({ force = false } = {}) => {
          if (!force && now() - get().busyLoadedAt < STALE_MS) return;
          try { set({ busy: await purohitApi.availability(), busyLoadedAt: now() }); } catch { /* keep what we have */ }
        },
        loadBookings: async ({ force = false } = {}) => {
          const st = get();
          if (!force && now() - st.bookingsLoadedAt < STALE_MS) return;
          // Nothing to ask for: no booking was placed from this browser and nobody is logged in.
          if (!st.refs.length && !isAuthenticated('customer')) { set({ bookings: [], bookingsLoadedAt: now() }); return; }
          try {
            const bookings = await purohitApi.myBookings(st.refs);
            set({ bookings, bookingsLoadedAt: now() });
          } catch { /* keep what we have */ }
        },
        loadReviews: async ({ force = false } = {}) => {
          if (!force && now() - get().reviewsLoadedAt < 60 * 1000) return;
          try { set({ reviews: await purohitApi.reviews(), reviewsLoadedAt: now() }); } catch { /* keep what we have */ }
        },

        /* ------------------------------ holds ----------------------------- */
        /**
         * Hold every cart item's slot for `minutes`. Returns { ok, conflicts: [cartId] }.
         * Checks against the slots the server reports as taken (`busy`) and this browser's own holds.
         */
        holdCart: (minutes = 10) => {
          const st = get();
          const live = st.holds.filter((h) => h.expiresAt > now());
          const conflicts = [];
          const newHolds = [];
          st.cart.forEach((item) => {
            const q = { panditId: item.panditId, date: item.form.date, slot: item.form.slot };
            const mine = live.find((h) => h.cartId === item.id);
            const taken = isSlotTaken({ bookings: st.busy, holds: [...live, ...newHolds] }, { ...q, ignoreHoldId: mine?.id });
            // Two items in the same cart for the same purohit/date/slot also conflict.
            if (taken) { conflicts.push(item.id); return; }
            newHolds.push({ id: mine?.id || newId('hold'), cartId: item.id, ...q, expiresAt: now() + minutes * 60 * 1000 });
          });
          if (conflicts.length) return { ok: false, conflicts };
          set({ holds: [...live.filter((h) => !st.cart.some((c) => c.id === h.cartId)), ...newHolds] });
          return { ok: true, conflicts: [], expiresAt: Math.min(...newHolds.map((h) => h.expiresAt)) };
        },
        releaseHolds: () => set((st) => ({ holds: st.holds.filter((h) => !st.cart.some((c) => c.id === h.cartId) && h.expiresAt > now()) })),

        /* ---------------------------- checkout ---------------------------- */
        /**
         * Turn the cart into bookings on the server (it checks the slots and prices again).
         * Online methods can't be charged yet → booking stays "Pending Payment".
         * Pay-on-service-day → goes straight to "Pending Purohit Approval".
         * Resolves { ok: true, ids, orderId } or { ok: false, reason: 'hold_expired' | 'slot_taken' | 'invalid' | 'error', items?, message? }.
         */
        placeOrder: async ({ paymentMethod, customer }) => {
          const st = get();
          const t = now();
          const missing = st.cart.filter((c) => !st.holds.some((h) => h.cartId === c.id && h.expiresAt > t));
          if (missing.length) return { ok: false, reason: 'hold_expired', items: missing.map((m) => m.id) };
          try {
            const res = await purohitApi.createBooking({
              paymentMethod,
              customer,
              items: st.cart.map((c) => ({ serviceId: c.serviceId, form: c.form })),
            });
            const ids = res.bookings.map((b) => b.id);
            set((s2) => ({
              bookings: [...res.bookings, ...s2.bookings.filter((b) => !ids.includes(b.id))],
              refs: [...res.bookings.map((b) => ({ id: b.id, token: b.token })), ...s2.refs],
              cart: [],
              holds: [],
            }));
            get().loadBusy({ force: true });
            return { ok: true, ids, orderId: res.orderId };
          } catch (e) {
            const { details } = apiError(e);
            const taken = details.find((d) => d.code === 'SLOT_TAKEN');
            if (taken) {
              get().loadBusy({ force: true });
              return { ok: false, reason: 'slot_taken', items: (taken.itemIndexes || []).map((i) => st.cart[i]?.id).filter(Boolean), message: errMsg(e) };
            }
            if (e?.status === 422) return { ok: false, reason: 'invalid', message: errMsg(e) };
            return { ok: false, reason: 'error', message: errMsg(e) };
          }
        },

        /* --------------------------- customer actions --------------------------- */
        cancelBooking: (id, reason = '') => act(() => purohitApi.cancelBooking(id, { token: tokenOf(id), reason })),
        /** Resolves false when the requested slot is not free (the server says why). */
        requestReschedule: (id, date, slot) => act(() => purohitApi.rescheduleBooking(id, { token: tokenOf(id), date, slot })),
        confirmCompletion: (id) => act(() => purohitApi.completeBooking(id, { token: tokenOf(id) })),
        addReview: async (id, rating, text) => {
          const ok = await act(() => purohitApi.reviewBooking(id, { token: tokenOf(id), rating, text }));
          if (ok) get().loadReviews({ force: true });
          return ok;
        },

        /* ---------------------------- admin actions ---------------------------- */
        loadAdminBookings: async () => {
          try { set({ adminBookings: await purohitApi.adminBookings() }); } catch (e) { toast.error(errMsg(e)); }
        },
        setBookingStatus: async (id, status, note = '') => {
          try {
            const next = await purohitApi.setBookingStatus(id, { status, note });
            set((st) => ({ adminBookings: swap(st.adminBookings, next) }));
            return true;
          } catch (e) { toast.error(errMsg(e)); return false; }
        },
        setPaymentStatus: async (id, paymentStatus) => {
          try {
            const next = await purohitApi.setPaymentStatus(id, { paymentStatus });
            set((st) => ({ adminBookings: swap(st.adminBookings, next) }));
            return true;
          } catch (e) { toast.error(errMsg(e)); return false; }
        },
        deleteBooking: async (id) => {
          try {
            await purohitApi.deleteBooking(id);
            set((st) => ({ adminBookings: st.adminBookings.filter((b) => b.id !== id) }));
            return true;
          } catch (e) { toast.error(errMsg(e)); return false; }
        },
      };
    },
    {
      name: PUJA_BOOKING_KEY,
      version: 2,
      storage: createJSONStorage(() => localStorage),
      // v1 kept the bookings themselves in this browser; they now live on the server.
      migrate: (persisted) => ({ cart: persisted?.cart || [], holds: persisted?.holds || [], refs: [] }),
      partialize: (st) => ({ cart: st.cart, holds: st.holds, refs: st.refs }),
    },
  ),
);

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === PUJA_BOOKING_KEY) usePujaBookingStore.persist.rehydrate();
  });
  // The old "My Puja Selection" list (no booking details) is replaced by the Puja Cart.
  try { localStorage.removeItem('mk_puja_selection_v1'); } catch { /* ignore */ }
}

export default usePujaBookingStore;
