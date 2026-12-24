import { parsePrice } from '../../../shared/utils/priceFormatter';

/** How many percent cheaper than the strike price, as a whole number (0 = show nothing). */
export const discountPercent = (price, mrp) => {
  const p = parsePrice(price);
  const m = parsePrice(mrp);
  if (!(m > p) || !(p > 0)) return 0;
  return Math.round(((m - p) / m) * 100);
};
