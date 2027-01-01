import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import toast from 'react-hot-toast';
import { purohitApi } from './purohitApi';
import { isAuthenticated } from '../../shared/api/tokenStorage';

/**
 * Puja cart + bookings.
 *
 * - cart:     configured bookings the customer added; shown inside the Mithilak cart and kept in this
 *             browser until checkout. The server stops two customers taking the same slot when it books.
 * - refs:     [{ id, token }] for every booking placed from this browser, so a booking made without an
 *             account (older ones) can still be opened; new bookings also belong to the account.
 * - bookings: the customer's bookings, loaded from the server (`loadBookings`).
 * - busy:     slots other customers already hold (no personal data), loaded from the server (`loadBusy`).
 * - reviews:  public reviews, loaded from the server (`loadReviews`).
 * - adminBookings: every booking, for the admin page (`loadAdminBookings`).
 */

export const PUJA_BOOKING_KEY = 'mk_puja_bookings_v1';
const now = () => Date.now();
const newId = (p) => `${p}_${now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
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
        removeFromCart: (id) => set((st) => ({ cart: st.cart.filter((x) => x.id !== id) })),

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

        /* ---------------------------- checkout ---------------------------- */
        // Puja is booked by the same checkout that places a product order, in two steps:
        // bookCart() takes the slots on the server, then keepBookings() when the checkout went through,
        // or releaseBookings() when the product payment did not.

        /** Resolves { ok: true, orderId, bookings, cartIds } or { ok: false, message }. The cart is untouched. */
        bookCart: async () => {
          const items = get().cart;
          try {
            const res = await purohitApi.createBooking({
              paymentMethod: 'pay_on_service', // puja is paid on the puja day
              items: items.map((c) => ({ serviceId: c.serviceId, form: c.form })),
            });
            return { ok: true, orderId: res.orderId, bookings: res.bookings, cartIds: items.map((c) => c.id) };
          } catch (e) {
            // Show on the cart lines what stopped it (slot taken, already booked…).
            get().loadBusy({ force: true });
            get().loadBookings({ force: true });
            return { ok: false, message: errMsg(e) };
          }
        },
        /** Safe to call twice for the same booking. */
        keepBookings: ({ bookings, cartIds }) => {
          const ids = bookings.map((b) => b.id);
          set((st) => ({
            bookings: [...bookings, ...st.bookings.filter((b) => !ids.includes(b.id))],
            refs: [...bookings.map((b) => ({ id: b.id, token: b.token })), ...st.refs.filter((r) => !ids.includes(r.id))],
            cart: st.cart.filter((c) => !cartIds.includes(c.id)),
          }));
          get().loadBusy({ force: true });
        },
        /** Resolves false when the server could not take them back (they are then still booked). */
        releaseBookings: async ({ orderId }) => {
          try {
            await purohitApi.releaseBooking(orderId);
            get().loadBusy({ force: true });
            return true;
          } catch {
            return false;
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
      migrate: (persisted) => ({ cart: persisted?.cart || [], refs: [] }),
      partialize: (st) => ({ cart: st.cart, refs: st.refs }),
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
