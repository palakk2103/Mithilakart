import React from 'react';
import { Minus, Plus, Trash2 } from 'lucide-react';
import { handleImageError } from '../../../../shared/utils/imageUtils';
import PriceTag from '../common/PriceTag';
import OfferBadge from '../common/OfferBadge';

const stockBadge = (item) => {
  const stock = Number(item.stock);
  if (!Number.isFinite(stock) || item.stock === null) return null;
  if (stock <= 0) return { text: 'Out of stock', cls: 'bg-rose-50 text-rose-700' };
  if (stock <= 20) return { text: `In Stock • ${stock} left`, cls: 'bg-emerald-50 text-emerald-700' };
  return { text: 'In Stock', cls: 'bg-emerald-50 text-emerald-700' };
};

/**
 * One cart / order line: a 72px image, name + brand + price/stock on
 * three short lines, and the quantity stepper with the delete button beside it
 * (one row, not stacked). `editable=false` renders the same row read-only.
 * The + button stops at `maxQuantity` (admin purchase limit or stock) and the
 * limit message appears the moment the shopper reaches it.
 * With `onOpen`, the picture and the name open the product page.
 */
const CartLine = ({ item, editable = true, busy = false, limitMessage, onIncrease, onDecrease, onRemove, onOpen }) => {
  const qty = Number(item.qty || item.quantity) || 1;
  const max = Number(item.maxQuantity) || 0;
  const atMax = max > 0 && qty >= max;
  const badge = stockBadge(item);
  const hasMrp = Number(item.oldPrice) > Number(item.price);

  return (
    <div data-testid="cart-line">
      {/* The price has its own full-width row: beside the stepper a phone leaves it too little room. */}
      <div className="grid grid-cols-[72px_minmax(0,1fr)_auto] gap-x-3 items-center">
        {/* Same square frame + same inner padding for every image, whatever its size or ratio. */}
        {onOpen ? (
          <button type="button" onClick={() => onOpen(item)} aria-label={`View ${item.name}`} data-testid="cart-line-image" className="relative row-span-2 w-[72px] h-[72px] rounded-xl bg-white border border-slate-200/80 p-1 flex items-center justify-center overflow-hidden cursor-pointer active:scale-95 transition-transform">
            <img src={item.image} alt={item.name} className="max-w-full max-h-full w-auto h-auto object-contain" loading="lazy" decoding="async" onError={handleImageError} />
            <OfferBadge price={item.price} mrp={hasMrp ? item.oldPrice : undefined} className="absolute top-0 left-0 z-10 text-[8.5px] px-1 py-[2px]" />
          </button>
        ) : (
          <div className="relative row-span-2 w-[72px] h-[72px] rounded-xl bg-white border border-slate-200/80 p-1 flex items-center justify-center overflow-hidden">
            <img src={item.image} alt={item.name} className="max-w-full max-h-full w-auto h-auto object-contain" loading="lazy" decoding="async" onError={handleImageError} />
            <OfferBadge price={item.price} mrp={hasMrp ? item.oldPrice : undefined} className="absolute top-0 left-0 z-10 text-[8.5px] px-1 py-[2px]" />
          </div>
        )}

        <div className="min-w-0">
          <h3 className="text-[15px] font-bold cd-heading leading-tight line-clamp-2">
            {onOpen ? <button type="button" onClick={() => onOpen(item)} data-testid="cart-line-name" className="text-left cursor-pointer hover:underline underline-offset-2">{item.name}</button> : item.name}
          </h3>
          {item.brand && <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wide leading-tight mt-0.5 truncate">{item.brand}</p>}
        </div>

        {editable ? (
          <div className="flex items-center gap-1 flex-shrink-0">
            <div className="flex items-center rounded-full border border-slate-300 bg-white h-10 select-none" data-testid="qty-stepper">
              <button
                type="button"
                aria-label={qty <= 1 ? 'Remove item' : 'Decrease quantity'}
                disabled={busy}
                onClick={qty <= 1 ? onRemove : onDecrease}
                className="w-9 h-10 flex items-center justify-center text-slate-700 active:scale-90 transition-transform disabled:opacity-40"
              >
                <Minus size={16} />
              </button>
              <span className="min-w-[20px] text-center text-[15px] font-bold text-slate-900" aria-live="polite">{qty}</span>
              <button
                type="button"
                aria-label="Increase quantity"
                disabled={busy || atMax}
                onClick={onIncrease}
                className="w-9 h-10 flex items-center justify-center text-slate-700 active:scale-90 transition-transform disabled:opacity-30"
              >
                <Plus size={16} />
              </button>
            </div>
            <button
              type="button"
              aria-label="Remove item"
              onClick={onRemove}
              className="w-9 h-9 rounded-full flex items-center justify-center text-rose-600 hover:bg-rose-50 active:scale-90 transition-transform"
            >
              <Trash2 size={17} />
            </button>
          </div>
        ) : (
          <span className="text-[12px] font-semibold text-slate-500 flex-shrink-0">Qty: {qty}</span>
        )}

        <div className="col-span-2 min-w-0">
          <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
            <PriceTag price={item.price} mrp={hasMrp ? item.oldPrice : undefined} size="md" plainClass="font-extrabold text-slate-900" />
            {badge && <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded leading-none ${badge.cls}`}>{badge.text}</span>}
          </div>
          {item.mergedFromLabel && (
            <p className="text-[10.5px] font-bold text-sky-700 bg-sky-50 border border-sky-200/70 rounded px-1.5 py-0.5 inline-block mt-1">
              Merged from {item.mergedFromLabel}
            </p>
          )}
        </div>
      </div>
      {atMax && limitMessage && (
        <p className="text-[11px] font-semibold text-amber-700 mt-1 pl-[84px]" role="status">
          {limitMessage}{max > 0 ? ` — max ${max} per customer` : ''}
        </p>
      )}
    </div>
  );
};

export default CartLine;
