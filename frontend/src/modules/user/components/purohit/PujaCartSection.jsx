import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { CalendarDays, MapPin, Pencil, Trash2, TriangleAlert, Video, Info, Flower2 } from 'lucide-react';
import usePujaBookingStore from '../../../../features/purohit/usePujaBookingStore';
import { panditImage, formatINR } from '../../../../features/purohit/selectors';
import { SERVICE_MODES, VENUES, formatDate, optionLabel } from '../../../../features/purohit/booking';
import { bookServicePath, PUJA_BOOKINGS_PATH } from '../../../../features/purohit/navigation';
import { formatPrice } from '../../../../shared/utils/priceFormatter';
import { handleImageError } from '../../../../shared/utils/imageUtils';

const money = (amount, plus) => `${formatINR(amount)}${plus ? '+' : ''}`;

/** "Puja Bookings" inside the Mithilak cart and checkout. `editable` shows Edit / Remove. */
const PujaCartSection = ({ puja, editable = true, accentHex }) => {
  const navigate = useNavigate();
  const removeFromCart = usePujaBookingStore((st) => st.removeFromCart);

  return (
    <section className="cd-card bg-white" data-testid="puja-section">
      <h2 className="flex items-center gap-2 text-[16px] font-bold cd-heading mb-2.5"><Flower2 size={19} /> Puja Bookings ({puja.count})</h2>
      <ul className="divide-y divide-slate-100">
        {puja.rows.map(({ item, listing, totals, problem, priceChanged }) => (
          <li key={item.id} className="py-3 first:pt-0 last:pb-0" data-testid={`puja-line-${item.serviceId}`}>
            <div className="flex gap-3">
              <img src={listing ? panditImage(listing.pandit) : panditImage({ name: item.panditName })} alt="" className="w-14 h-14 rounded-xl object-cover flex-shrink-0" onError={handleImageError} />
              <div className="min-w-0 flex-1">
                <p className="text-[14px] font-bold text-slate-900 leading-snug">{item.ritualName}</p>
                <p className="text-[12px] font-semibold text-slate-500">{item.panditName}</p>
                <p className="text-[11.5px] font-semibold text-slate-600 mt-1 flex items-start gap-1">
                  <CalendarDays size={12} className="flex-shrink-0 mt-[2px]" /> <span>{formatDate(item.form.date)} · {item.form.slot}</span>
                </p>
                <p className="text-[11.5px] font-semibold text-slate-500 mt-0.5 flex items-start gap-1">
                  {item.form.mode === 'online' ? <Video size={12} className="flex-shrink-0 mt-[2px]" /> : <MapPin size={12} className="flex-shrink-0 mt-[2px]" />}
                  <span className="break-words min-w-0">
                    {optionLabel(SERVICE_MODES, item.form.mode)}
                    {item.form.mode !== 'online' && <> · {optionLabel(VENUES, item.form.venue)} · {item.form.address}, {item.form.pincode}</>}
                  </span>
                </p>
                <p className="text-[11.5px] font-semibold text-slate-500 mt-0.5 break-words">{item.form.name} · {item.form.phone}</p>
              </div>
              <div className="text-right flex-shrink-0">
                <p className="text-[15px] font-extrabold text-slate-900">{money(totals.total, totals.travelPending)}</p>
                {priceChanged && <p className="text-[10px] font-bold text-amber-600">Price updated</p>}
              </div>
            </div>

            {problem && (
              <p className="mt-2 flex items-start gap-1.5 text-[12px] font-bold text-rose-600 bg-rose-50 rounded-lg px-2.5 py-2" role="alert" data-testid="puja-problem">
                <TriangleAlert size={14} className="flex-shrink-0 mt-[1px]" />
                <span>
                  {problem}
                  {problem.includes('My Bookings') && <button type="button" onClick={() => navigate(PUJA_BOOKINGS_PATH)} className="ml-1.5 underline">Open</button>}
                </span>
              </p>
            )}

            {editable && (
              <div className="mt-2 flex items-center justify-end gap-2">
                {listing && (
                  <button type="button" onClick={() => navigate(`${bookServicePath({ id: item.serviceId })}?edit=${encodeURIComponent(item.id)}`)} aria-label={`Edit ${item.ritualName} booking`} data-testid={`puja-edit-${item.serviceId}`} className="inline-flex items-center gap-1 px-3 h-8 rounded-lg text-[12px] font-bold border" style={{ color: accentHex, borderColor: accentHex }}>
                    <Pencil size={13} /> Edit
                  </button>
                )}
                <button type="button" onClick={() => { removeFromCart(item.id); toast(`Removed ${item.ritualName}`); }} aria-label={`Remove ${item.ritualName}`} data-testid={`puja-remove-${item.serviceId}`} className="inline-flex items-center gap-1 px-3 h-8 rounded-lg text-[12px] font-bold text-rose-600 bg-rose-50 border border-rose-100">
                  <Trash2 size={13} /> Remove
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>
      <p className="mt-2.5 flex items-start gap-1.5 text-[11.5px] font-semibold text-slate-500">
        <Info size={13} className="flex-shrink-0 mt-[1px]" /> Puja is paid on the puja day. It is confirmed after the purohit approves it; follow it in My Bookings.
      </p>
    </section>
  );
};

/** What is paid now (products) and what is paid on the puja day, kept apart. */
export const PujaTotals = ({ puja, bill }) => (
  <section className="cd-card bg-white space-y-1.5" data-testid="puja-totals">
    {bill && (
      <div className="flex justify-between gap-3 text-[13.5px]">
        <span className="font-semibold text-slate-600">Products (pay now / on delivery)</span>
        <span className="font-extrabold text-slate-900">{formatPrice(bill.total, bill.total % 1 !== 0)}</span>
      </div>
    )}
    <div className="flex justify-between gap-3 text-[13.5px]">
      <span className="font-semibold text-slate-600">Puja (pay on puja day)</span>
      <span className="font-extrabold text-slate-900" data-testid="puja-total">{money(puja.total, puja.travelPending)}</span>
    </div>
    {puja.travelPending && <p className="text-[11px] font-semibold text-slate-400">+ travel charges, told separately by the purohit.</p>}
  </section>
);

export default PujaCartSection;
