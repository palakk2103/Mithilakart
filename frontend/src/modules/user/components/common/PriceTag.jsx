import { useLayoutEffect, useRef } from 'react';
import { formatPrice, parsePrice } from '../../../../shared/utils/priceFormatter';
import priceTagImage from '../../../../assets/price-tag.png';
import OfferBadge from './OfferBadge';

// "₹1,299" for numbers, "₹1299" for already-formatted strings, without doubling the symbol.
const money = (v) => {
  if (v === undefined || v === null || v === '') return '';
  if (typeof v === 'number') return formatPrice(v);
  const s = String(v).trim();
  return s.startsWith('₹') ? s : `₹${s}`;
};

const SIZES = {
  xs: 'text-[12px] md:text-[14px]',
  sm: 'text-[14px]',
  md: 'text-[16px]',
  lg: 'text-[19px]',
  xl: 'text-[23px]',
};

// The tag picture's zigzag ends keep their shape; only the middle stretches to the price's width.
const TAG_STYLE = {
  borderStyle: 'solid',
  borderColor: 'transparent',
  borderWidth: '0 0.3em',
  borderImage: `url(${priceTagImage}) 0 11 fill / 0 0.3em stretch`,
  padding: '0.22em 0.16em',
};

// Low enough for two four-digit prices on one line in a three-column card on a 320px phone.
const MIN_FONT_PX = 8.5;

/** Shrinks the text when the line is wider than its space (narrow cards). It wraps only if even the smallest text does not fit. */
const useFitOneLine = (deps) => {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const fit = () => {
      el.style.fontSize = '';
      el.style.flexWrap = '';
      // A few passes: beside another item, the space itself can get smaller once the text does.
      for (let pass = 0; pass < 4; pass += 1) {
        const room = el.clientWidth;
        const need = el.scrollWidth;
        if (!(room > 0 && need > room)) return;
        const size = (parseFloat(getComputedStyle(el).fontSize) * room) / need;
        el.style.fontSize = `${Math.max(size, MIN_FONT_PX)}px`;
        if (size < MIN_FONT_PX) {
          el.style.flexWrap = 'wrap';
          return;
        }
      }
    };
    fit();
    document.fonts?.ready?.then(fit);
    if (typeof ResizeObserver === 'undefined' || !el.parentElement) return undefined;
    const observer = new ResizeObserver(fit);
    observer.observe(el.parentElement);
    return () => observer.disconnect();
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps
  return ref;
};

/**
 * The price of a product. With a strike (MRP) price it is one line: the price on the yellow tag,
 * then the struck-through MRP. Without one it stays plain bold text.
 * On product cards the discount is the red <OfferBadge> on the picture. On cart lines and detail
 * pages pass `badge` to put it at the start of this line; `badgeClass` sizes it.
 */
const PriceTag = ({
  price,
  mrp,
  size = 'sm',
  plainClass = 'font-black text-slate-900',
  className = '',
  testId,
  badge = false,
  badgeClass = 'text-[0.66em] px-1.5 py-[0.3em]',
}) => {
  const sizeClass = SIZES[size] || SIZES.sm;
  const hasStrike = parsePrice(mrp) > parsePrice(price) && parsePrice(price) > 0;
  const ref = useFitOneLine([price, mrp, size, badge]);

  if (!hasStrike) {
    return (
      <span key="plain" data-testid={testId} className={`inline-flex items-baseline ${className}`}>
        <span className={`${sizeClass} ${plainClass}`}>{money(price)}</span>
      </span>
    );
  }

  return (
    <span ref={ref} key="strike" data-testid={testId} className={`inline-flex items-center gap-[0.3em] min-w-0 max-w-full whitespace-nowrap leading-tight ${sizeClass} ${className}`}>
      {badge && <OfferBadge price={price} mrp={mrp} className={`flex-shrink-0 ${badgeClass}`} />}
      <span data-testid="price-label" className="flex-shrink-0 font-black text-slate-900 select-none" style={TAG_STYLE}>{money(price)}</span>
      <span data-testid="price-mrp" className="flex-shrink-0 line-through font-semibold text-slate-400 text-[0.86em]">{money(mrp)}</span>
    </span>
  );
};

export default PriceTag;
