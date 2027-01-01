import { useEffect, useMemo } from 'react';
import usePujaBookingStore from './usePujaBookingStore';
import { usePurohitCatalog, buildListings } from './selectors';
import { isActiveBooking, isSlotTaken, priceBreakdown, validateBookingForm } from './booking';

/**
 * The puja part of the cart and checkout: every saved booking with today's price and whatever stops it
 * being booked. Pass `enabled: false` where puja does not belong (other sections, Buy Now, logged out).
 */
export default function usePujaCart(enabled = true) {
  const catalog = usePurohitCatalog();
  const cart = usePujaBookingStore((st) => st.cart);
  const busy = usePujaBookingStore((st) => st.busy);
  const bookings = usePujaBookingStore((st) => st.bookings);
  const active = enabled && cart.length > 0;

  useEffect(() => {
    if (!active) return;
    const store = usePujaBookingStore.getState();
    store.loadBusy({ force: true });
    store.loadBookings({ force: true });
  }, [active]);

  return useMemo(() => {
    const ready = catalog.status === 'ready';
    const live = new Map(buildListings(catalog).map((l) => [l.service.id, l]));
    const items = enabled ? cart : [];
    const rows = items.map((item, index) => {
      const listing = live.get(item.serviceId) || null;
      const totals = listing ? priceBreakdown(listing.service, item.form) : item.totals;
      const sameSlot = (x) => x.panditId === item.panditId && x.date === item.form.date && x.slot === item.form.slot;
      const bookedByMe = bookings.some((b) => isActiveBooking(b) && sameSlot(b));
      const twice = items.slice(0, index).some((c) => sameSlot({ panditId: c.panditId, date: c.form.date, slot: c.form.slot }));
      let problem = '';
      if (ready) {
        if (!listing) problem = 'This puja is no longer available — please remove it.';
        else if (listing.pandit.available === false) problem = `${item.panditName} is not accepting bookings right now.`;
        else if (bookedByMe) problem = 'You have already booked this puja — see My Bookings, then remove it here.';
        else if (twice || isSlotTaken({ bookings: busy }, { panditId: item.panditId, date: item.form.date, slot: item.form.slot })) problem = 'This time slot is no longer available — edit and choose another.';
        else {
          const errors = validateBookingForm(item.form, { service: listing.service, pandit: listing.pandit, settings: catalog.settings });
          const first = errors.date || errors.slot || errors.mode;
          if (first) problem = `${first} — edit this booking.`;
        }
      }
      return { item, listing, totals, problem, priceChanged: Boolean(listing && listing.service.price !== item.price) };
    });
    return {
      rows,
      count: rows.length,
      ready,
      total: rows.reduce((sum, r) => sum + (r.totals?.total || 0), 0),
      travelPending: rows.some((r) => r.totals?.travelPending),
      // Nothing can be booked until today's catalogue has been read.
      blocked: rows.length > 0 && (!ready || rows.some((r) => r.problem)),
    };
  }, [catalog, cart, busy, bookings, enabled]);
}
