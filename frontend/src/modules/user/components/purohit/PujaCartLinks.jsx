import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarCheck } from 'lucide-react';
import usePujaBookingStore from '../../../../features/purohit/usePujaBookingStore';
import { PUJA_BOOKINGS_PATH } from '../../../../features/purohit/navigation';

/**
 * "My Bookings (n)" pill, rendered only when there is something to show. Puja items in the cart are
 * counted on the normal cart icon and "View Cart" bar, so there is no second cart button here.
 */
const PujaCartLinks = ({ className = '', compact = false }) => {
  const navigate = useNavigate();
  const bookingCount = usePujaBookingStore((st) => st.bookings.length);
  // Bookings come from the server; there is something to load only if this browser placed one (or the shopper is logged in).
  useEffect(() => { usePujaBookingStore.getState().loadBookings(); }, []);
  if (!bookingCount) return null;

  const pill = 'inline-flex items-center gap-1.5 rounded-full font-black shadow-sm active:scale-95 transition-transform cursor-pointer whitespace-nowrap';
  const size = compact ? 'px-2.5 py-1.5 text-[11px]' : 'px-3 py-1.5 text-[11.5px] md:text-[12.5px]';
  return (
    <div className={`flex items-center gap-2 flex-wrap ${className}`}>
      <button type="button" onClick={() => navigate(PUJA_BOOKINGS_PATH)} data-testid="puja-bookings-link" className={`${pill} ${size} bg-white text-[color:var(--ml-primary,#207C8A)] border border-[color:var(--ml-primary,#207C8A)]/40`}>
        <CalendarCheck size={13} /> {compact ? `Bookings (${bookingCount})` : `My Bookings (${bookingCount})`}
      </button>
    </div>
  );
};

export default PujaCartLinks;
