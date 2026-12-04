// One discount badge for every product card in the storefront. It sits on top of product photos
// (dark, bright, green…), so it keeps a single vivid, high-contrast colour on every tab instead of
// each tab's own (often photo-coloured) green/teal/orange.
export const DISCOUNT_BADGE_COLOR = 'bg-gradient-to-r from-[#FF3B30] to-[#E11D48] text-white ring-[1.5px] ring-white shadow-[0_2px_6px_rgba(225,29,72,0.45)]';

// Compact size for the small 3-up cards (Quick Shop home rails). MithilaProductCard sizes its own.
export const DISCOUNT_BADGE_COMPACT = `${DISCOUNT_BADGE_COLOR} text-[9.5px] font-black tracking-wide px-1.5 py-[3px] rounded-md leading-none`;
