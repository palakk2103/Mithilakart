import { tName } from '../../../../shared/utils/translateName';
import { DISCOUNT_BADGE_COLOR } from './discountBadge';
import { discountPercent } from '../../utils/discountPercent';

/**
 * The red "X% OFF" badge. It works itself out from the price and the strike price, so it shows on
 * everything that has one. `label` is used only when there is no strike price to calculate from.
 * `className` sets position and size.
 */
const OfferBadge = ({ price, mrp, label, className = 'text-[9.5px] px-1.5 py-[3px]' }) => {
  const percent = discountPercent(price, mrp);
  const text = percent >= 1 ? `${percent}% OFF` : label;
  if (!text) return null;
  return (
    <span data-testid="discount-badge" className={`inline-block ${DISCOUNT_BADGE_COLOR} font-black uppercase tracking-wide rounded-md leading-none whitespace-nowrap ${className}`}>
      {tName(text)}
    </span>
  );
};

export default OfferBadge;
