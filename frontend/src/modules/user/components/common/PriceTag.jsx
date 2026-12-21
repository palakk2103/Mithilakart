import { formatPrice, parsePrice } from '../../../../shared/utils/priceFormatter';

// "₹1,299" for numbers, "₹1299" for already-formatted strings, without doubling the symbol.
const money = (v) => {
  if (v === undefined || v === null || v === '') return '';
  if (typeof v === 'number') return formatPrice(v);
  const s = String(v).trim();
  return s.startsWith('₹') ? s : `₹${s}`;
};

const SIZES = {
  xs: { text: 'text-[12px] md:text-[14px]', chip: 'text-[11px] md:text-[12.5px] px-1.5 py-[1px] rounded-[3px]', mrp: 'text-[9px] md:text-[10px]', off: 'text-[9px]' },
  sm: { text: 'text-[14px]', chip: 'text-[13px] px-1.5 py-[1px] rounded-[3px]', mrp: 'text-[10.5px]', off: 'text-[10px]' },
  md: { text: 'text-[16px]', chip: 'text-[15px] px-2 py-0.5 rounded-[4px]', mrp: 'text-[11.5px]', off: 'text-[11px]' },
  lg: { text: 'text-[19px]', chip: 'text-[18px] px-2.5 py-0.5 rounded-[4px]', mrp: 'text-[12.5px]', off: 'text-[12px]' },
  xl: { text: 'text-[23px]', chip: 'text-[22px] px-3 py-0.5 rounded-[5px]', mrp: 'text-[14px]', off: 'text-[13px]' },
};

/** "Half Price" / "30% OFF" label for a product, from its price and MRP. */
export const discountLabel = (price, mrp) => {
  const p = parsePrice(price);
  const m = parsePrice(mrp);
  if (!(m > p) || !(p > 0)) return '';
  const pct = Math.round(((m - p) / m) * 100);
  if (pct < 1) return '';
  return pct === 50 ? 'Half Price' : `${pct}% OFF`;
};

/**
 * The price of a product. When a strike (MRP) price is set it is shown as the app's yellow price label
 * with the struck-through "MRP ₹x" next to it; with no strike price it stays plain bold text.
 * Used wherever a product price with a strike price appears (cards, cart, wishlist, saved, PDP…).
 */
const PriceTag = ({
  price,
  mrp,
  size = 'sm',
  showOff = false,
  mrpPrefix = 'MRP ',
  plainClass = 'font-black text-slate-900',
  className = '',
  testId,
}) => {
  const s = SIZES[size] || SIZES.sm;
  const hasStrike = parsePrice(mrp) > parsePrice(price) && parsePrice(price) > 0;
  const off = showOff && hasStrike ? discountLabel(price, mrp) : '';

  if (!hasStrike) {
    return (
      <span data-testid={testId} className={`inline-flex items-baseline ${className}`}>
        <span className={`${s.text} ${plainClass}`}>{money(price)}</span>
      </span>
    );
  }

  return (
    <span data-testid={testId} className={`inline-flex flex-col items-start ${className}`}>
      <span className="inline-flex items-center gap-1.5 flex-wrap">
        <span data-testid="price-label" className={`bg-[#FFD633] text-slate-900 font-black leading-tight select-none whitespace-nowrap ${s.chip}`}>{money(price)}</span>
        <span data-testid="price-mrp" className={`text-slate-400 line-through font-semibold leading-none whitespace-nowrap ${s.mrp}`}>{mrpPrefix}{money(mrp)}</span>
      </span>
      {off && <span data-testid="price-off" className={`font-bold text-sky-600 mt-0.5 leading-none ${s.off}`}>{off}</span>}
    </span>
  );
};

export default PriceTag;
