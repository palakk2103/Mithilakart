import React from 'react';
import { Heart, Star } from 'lucide-react';
import { tName } from '../../../../shared/utils/translateName';
import { handleImageError, getImageUrl } from '../../../../shared/utils/imageUtils';
import { formatPrice, parsePrice } from '../../../../shared/utils/priceFormatter';
import useTabTheme from '../../../../shared/hooks/useTabTheme';
import { usePublicConfig } from '../../../../shared/config/publicConfig';
import useWishlistToggle from '../../hooks/useWishlistToggle';
import CartQtyControl from './CartQtyControl';
import ShareButton from './ShareButton';
import { DISCOUNT_BADGE_COLOR } from './discountBadge';

/**
 * THE product card. Home's "Today's Special Deals" card, extracted so every
 * product grid/rail in the customer app (Home, Wishlist, Search, Category, Deals,
 * Rails, Section pages…) renders with the same size, spacing and layout.
 *
 * Do not copy this markup into pages — pass props instead. If the design needs to
 * change, change it here and every page follows.
 */

// Mithila decorative corner flower
export const CornerFlower = ({ color = '#65B842' }) => (
  <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-[10px] h-[10px] md:w-[13px] md:h-[13px] opacity-85 select-none pointer-events-none">
    <path d="M12 2C13 4.5 13 4.5 12 7C11 4.5 11 4.5 12 2Z" fill={color} />
    <path d="M12 22C13 19.5 13 19.5 12 17C11 19.5 11 19.5 12 22Z" fill={color} />
    <path d="M2 12C4.5 13 4.5 13 7 12C4.5 11 4.5 11 2 12Z" fill={color} />
    <path d="M22 12C19.5 13 19.5 13 17 12C19.5 11 19.5 11 22 12Z" fill={color} />
    <circle cx="12" cy="8.5" r="2.2" fill="#E67E22" />
    <circle cx="12" cy="15.5" r="2.2" fill="#E67E22" />
    <circle cx="8.5" cy="12" r="2.2" fill="#E67E22" />
    <circle cx="15.5" cy="12" r="2.2" fill="#E67E22" />
    <circle cx="12" cy="12" r="2.4" fill="#D35400" />
    <circle cx="12" cy="12" r="0.8" fill="#FFF" />
  </svg>
);

// Mithila bottom flourish divider
export const CardBottomDivider = ({ color = '#65B842' }) => (
  <div className="w-full flex items-center justify-center my-1 select-none pointer-events-none">
    <svg viewBox="0 0 120 24" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-[65px] md:w-[85px] h-auto">
      <path d="M45 12 C35 14, 20 15, 10 12" stroke={color} strokeWidth="1.2" strokeLinecap="round" fill="none" />
      <path d="M35 13 C34 11, 31 11, 30 12.5" fill={color} />
      <circle cx="32" cy="14.5" r="1.2" fill="#D35400" />
      <path d="M75 12 C85 14, 100 15, 110 12" stroke={color} strokeWidth="1.2" strokeLinecap="round" fill="none" />
      <path d="M85 13 C86 11, 89 11, 90 12.5" fill={color} />
      <circle cx="88" cy="14.5" r="1.2" fill="#D35400" />
      <circle cx="60" cy="12" r="3.5" fill="#E67E22" />
      <circle cx="60" cy="5.5" r="2.2" fill="#D35400" />
      <circle cx="60" cy="18.5" r="2.2" fill="#D35400" />
      <circle cx="53.5" cy="12" r="2.2" fill="#D35400" />
      <circle cx="66.5" cy="12" r="2.2" fill="#D35400" />
    </svg>
  </div>
);

const DISCOUNT_BADGE = DISCOUNT_BADGE_COLOR;

/**
 * Admin-uploaded decorative frame (Admin → Product card frames), one per section.
 * The frame is a 3:4 picture. Cards are usually taller than 3:4, so the top (fish /
 * vines) and the bottom (peacocks / lotus) are drawn at their natural size and only
 * the plain middle band stretches — ornaments never get squashed.
 */
const FRAME_RATIO = 4 / 3;      // frame height / width
const FRAME_TOP_PART = 0.5;     // share of the picture kept as the top piece
const FRAME_BOTTOM_PART = 0.25; // share of the picture kept as the bottom piece

// Defaults match the server's; the admin can change them per section (fit + clear space).
const FRAME_DEFAULTS = { fit: 'smart', padTop: 19, padSide: 10, padBottom: 17 };
// Add button sits between the two peacocks.
const FRAME_ACTION_STYLE = { marginInline: '9%' };

const FrameBackdrop = ({ url, fit }) => {
  const bg = { backgroundImage: `url("${url}")`, backgroundRepeat: 'no-repeat' };
  if (fit !== 'smart') {
    return (
      <div aria-hidden="true" data-testid="card-frame" data-fit={fit} className="absolute inset-0 overflow-hidden rounded-[10px] md:rounded-[14px] pointer-events-none">
        <div className="absolute inset-0" style={{ ...bg, backgroundSize: fit === 'cover' ? 'cover' : '100% 100%', backgroundPosition: 'center' }} />
      </div>
    );
  }
  return (
    <div aria-hidden="true" data-testid="card-frame" data-fit="smart" className="absolute inset-0 overflow-hidden rounded-[10px] md:rounded-[14px] pointer-events-none">
      <div className="absolute inset-0" style={{ ...bg, backgroundSize: '100% 100%' }} />
      <div
        className="absolute inset-x-0 top-0 w-full"
        style={{ ...bg, aspectRatio: `1 / ${FRAME_RATIO * FRAME_TOP_PART}`, backgroundSize: '100% auto', backgroundPosition: 'top' }}
      />
      <div
        className="absolute inset-x-0 bottom-0 w-full"
        style={{ ...bg, aspectRatio: `1 / ${FRAME_RATIO * FRAME_BOTTOM_PART}`, backgroundSize: '100% auto', backgroundPosition: 'bottom' }}
      />
    </div>
  );
};

// Per-tab colours. Only colours differ between tabs — never sizes or spacing.
const VARIANTS = {
  default: {
    card: 'border-[#EADCC9]/70 hover:border-[#3E5A44]/35',
    dashed: 'border-[#D35400]/20',
    imageBox: 'border-[#EADCC9]/40',
    ratingBox: 'border-[#EADCC9]/30',
    divider: 'border-[#EADCC9]/40',
    ornament: '#65B842',
  },
  mithilak: {
    card: 'border-[color:var(--ml-primary,#207C8A)]/25 hover:border-[color:var(--ml-primary,#207C8A)]/50',
    dashed: 'border-[color:var(--ml-primary,#207C8A)]/20',
    imageBox: 'border-[color:var(--ml-primary,#207C8A)]/15',
    ratingBox: 'border-[color:var(--ml-primary,#207C8A)]/20',
    divider: 'border-[color:var(--ml-primary,#207C8A)]/20',
    ornament: '#207C8A',
  },
};

const firstImage = (p) => {
  const img = p?.image || p?.img || p?.imageUrl || p?.images?.[0]?.url || p?.images?.[0];
  return typeof img === 'string' ? img : '';
};

// "₹1,299" for numbers, "₹1299" for already-formatted strings, without doubling the symbol.
const money = (v) => {
  if (v === undefined || v === null || v === '') return '';
  if (typeof v === 'number') return formatPrice(v);
  const s = String(v).trim();
  return s.startsWith('₹') ? s : `₹${s}`;
};

const isPositive = (v) => parsePrice(v) > 0;

/**
 * Reads the many product shapes used across the app into the fields the card shows.
 * Anything passed explicitly as a prop wins over what is derived here.
 */
export const cardFieldsFromProduct = (p = {}) => {
  const price = p.price ?? p.salePrice;
  const mrp = p.mrp ?? p.oldPrice;
  const priceN = parsePrice(price);
  const mrpN = parsePrice(mrp);
  const off = mrpN > priceN && priceN > 0 ? Math.round(((mrpN - priceN) / mrpN) * 100) : 0;
  return {
    title: p.title || p.name || p.label || '',
    image: firstImage(p),
    brand: p.brand || '',
    price,
    mrp: mrpN > priceN ? mrp : undefined,
    discount: p.discount || p.off || (off > 0 ? `${off}% OFF` : null),
    rating: Number(p.rating || p.ratingAvg) || 0,
  };
};

const MithilaProductCard = React.memo(({
  product,            // the real product: used for wishlist, share and cart controls
  title, image, brand, price, mrp, discount, rating,   // optional display overrides
  onOpen,             // (product) => void; whole card is clickable when given
  onAddToCart,        // (product, event) => void; custom add (cart control still shows qty)
  ctaLabel,
  ctaDisabled = false,
  action = null,      // replaces the Add / qty control (e.g. "Move to cart")
  hideHeart = false,  // wishlist page: the heart is replaced by its own delete button
  imageOverlay = null,// extra nodes placed inside the image box (e.g. a remove button)
  note = null,        // small line under the price (e.g. "From Quick Shop")
  detailExtra = null, // extra nodes under the note (e.g. quantity + stock badge on Saved for Later)
  outOfStock = false,
  variant,            // 'default' | 'mithilak'; defaults to the active tab
  frame,              // frame settings {imageUrl, fit, padTop, padSide, padBottom}; undefined = the active section's admin frame, null = none (admin preview uses this)
  className = '',
  testId = 'product-card',
}) => {
  const { isWishlisted: checkWishlisted, toggle: toggleWishlist } = useWishlistToggle();
  const { activeFlow } = useTabTheme();
  const frameCfg = usePublicConfig().productCardFrames?.[activeFlow];
  const frameSet = frame !== undefined ? frame : (frameCfg?.enabled ? frameCfg : null);
  const frameUrl = frameSet?.imageUrl ? getImageUrl(frameSet.imageUrl) : '';
  const fr = { ...FRAME_DEFAULTS, ...(frameSet || {}) };
  const framePadding = frameUrl ? { paddingTop: `${fr.padTop}%`, paddingBottom: `${fr.padBottom}%`, paddingInline: `${fr.padSide}%` } : undefined;
  const v = VARIANTS[variant || (activeFlow === 'mithilak' ? 'mithilak' : 'default')] || VARIANTS.default;

  const target = product || {};
  const d = cardFieldsFromProduct(target);
  const cardTitle = title ?? d.title;
  const cardImage = image ?? d.image;
  const cardBrand = (brand ?? d.brand) || 'MITHILAKART';
  const cardPrice = price ?? d.price;
  const cardMrp = mrp !== undefined ? mrp : d.mrp;
  const cardDiscount = discount !== undefined ? discount : d.discount;
  const cardRating = rating !== undefined ? rating : d.rating;
  const wishlisted = checkWishlisted(target);
  const showMrp = cardMrp && isPositive(cardMrp) && parsePrice(cardMrp) > parsePrice(cardPrice);

  return (
    <div
      data-testid={testId}
      onClick={onOpen ? () => onOpen(target) : undefined}
      className={`flex flex-col ${onOpen ? 'cursor-pointer' : ''} group w-full h-full relative ${frameUrl ? 'rounded-[10px] md:rounded-[14px]' : `bg-[#FFFDF9] border ${v.card} rounded-[18px] md:rounded-[24px] p-2 md:p-3 shadow-[0_2px_8px_rgba(61,35,20,0.015)] hover:shadow-[0_6px_18px_rgba(61,35,20,0.04)]`} transition-all duration-300 select-none justify-between ${className}`}
      style={framePadding}
    >
      {frameUrl && <FrameBackdrop url={frameUrl} fit={fr.fit} />}
      {/* Inner decorative dashed border */}
      {!frameUrl && <div className={`absolute inset-0.5 md:inset-1 pointer-events-none border border-dashed ${v.dashed} rounded-[15px] md:rounded-[20px]`} />}

      {/* Corner ornaments */}
      {!frameUrl && <>
        <div className="absolute top-0.5 left-0.5 md:top-1 md:left-1 z-10"><CornerFlower color={v.ornament} /></div>
        <div className="absolute top-0.5 right-0.5 md:top-1 md:right-1 z-10"><CornerFlower color={v.ornament} /></div>
        <div className="absolute bottom-0.5 left-0.5 md:bottom-1 md:left-1 z-10"><CornerFlower color={v.ornament} /></div>
        <div className="absolute bottom-0.5 right-0.5 md:bottom-1 md:right-1 z-10"><CornerFlower color={v.ornament} /></div>
      </>}

      {/* Image */}
      <div className={`relative aspect-square rounded-[14px] md:rounded-[18px] overflow-hidden bg-white/50 border ${v.imageBox} p-1`}>
        <img
          src={cardImage}
          alt={cardTitle}
          className={`w-full h-full object-cover rounded-[11px] md:rounded-[15px] group-hover:scale-[1.04] transition-transform duration-500 ${outOfStock ? 'opacity-50 grayscale' : ''}`}
          loading="lazy"
          decoding="async"
          onError={handleImageError}
        />

        <ShareButton product={target} size={11} className="absolute top-9 right-1.5 md:top-11 md:right-2 z-10 !w-6 !h-6 md:!w-7 md:!h-7" />

        {!hideHeart && <button
          type="button"
          aria-pressed={wishlisted}
          aria-label={wishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
          data-testid="wishlist-heart"
          onClick={(e) => {
            e.stopPropagation();
            e.preventDefault();
            toggleWishlist({ ...target, image: target.image || cardImage, title: target.title || cardTitle });
          }}
          className="absolute top-1.5 right-1.5 md:top-2 md:right-2 w-6 h-6 md:w-7 md:h-7 rounded-full bg-white/90 backdrop-blur-xs shadow-sm flex items-center justify-center text-slate-700 hover:text-red-500 z-10 transition-all duration-200 active:scale-85"
        >
          <Heart
            size={11}
            className={`transition-colors ${wishlisted ? 'fill-red-500 stroke-red-500 text-red-500' : 'stroke-[#3F2A20] fill-none'}`}
          />
        </button>}

        {cardDiscount && (
          <div data-testid="discount-badge" className={`absolute top-1.5 left-1.5 ${DISCOUNT_BADGE} text-[9px] md:text-[10.5px] font-black uppercase tracking-wide px-1.5 py-[3px] md:px-2 md:py-1 rounded-md leading-none z-10`}>
            {tName(cardDiscount)}
          </div>
        )}

        {cardRating > 0 && (
          <div className={`absolute bottom-1 left-1 md:bottom-2 md:left-2 flex items-center gap-0.5 bg-white/95 backdrop-blur-xs px-1.5 py-0.5 rounded-[4px] shadow-xs border ${v.ratingBox}`}>
            <span className="text-[8px] md:text-[9.5px] font-black text-slate-800">{cardRating}</span>
            <Star size={7} fill="currentColor" className="text-amber-500 stroke-none" />
          </div>
        )}

        {imageOverlay}
      </div>

      {/* Details */}
      <div className="pt-2 pb-0.5 px-0.5 relative z-10 flex flex-col justify-between flex-1">
        <div>
          <span className="text-slate-400 text-[8.5px] md:text-[9.5px] font-bold block uppercase tracking-wider line-clamp-1">{cardBrand}</span>
          <h3 className="text-[11px] md:text-[13px] font-black text-[#3F2A20] line-clamp-1 leading-tight mt-0.5" title={cardTitle}>
            {cardTitle}
          </h3>

          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-[12px] md:text-[14px] font-black text-slate-900">{money(cardPrice)}</span>
            {showMrp && (
              <span className="text-[9px] md:text-[10px] text-gray-400 line-through font-semibold">{money(cardMrp)}</span>
            )}
          </div>
          {note && <p className="text-[9px] md:text-[10px] font-semibold text-slate-500 mt-0.5 line-clamp-1">{note}</p>}
          {detailExtra}
        </div>

        {/* Add to cart */}
        <div className={`mt-2.5 flex items-center justify-center pt-1 ${frameUrl ? '' : `w-full border-t ${v.divider}`}`} style={frameUrl ? FRAME_ACTION_STYLE : undefined}>
          {outOfStock ? (
            <span className="block w-full text-center text-[12px] font-bold text-rose-600 bg-rose-50 rounded-lg h-8 leading-8">Out of stock</span>
          ) : action || (
            <CartQtyControl
              product={target}
              className="w-full"
              disabled={ctaDisabled}
              disabledLabel={ctaLabel}
              onAdd={onAddToCart ? (e) => onAddToCart(target, e) : null}
            />
          )}
        </div>

        {!frameUrl && <CardBottomDivider color={v.ornament} />}
      </div>
    </div>
  );
});

export default MithilaProductCard;
