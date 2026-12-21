import React from 'react';
import MithilaProductCard from '../common/MithilaProductCard';
import { usePublicConfig } from '../../../../shared/config/publicConfig';

const TAB_TO_FLOW = { mithilakart: 'mithilakart', mithilak: 'mithilak', quick_shop: 'quickshop', groceries_fresh: 'freshgrocery' };

const TAB_LABEL = { mithilakart: 'Mithilakart', mithilak: 'Mithilak', quick_shop: 'Quick Shop', groceries_fresh: 'Fresh & Groceries' };

/** Same width as Home's deal tiles, so rails/wishlist cards are never narrower than the reference. */
export const RAIL_CARD_WIDTH = 'w-[165px] sm:w-[195px] md:w-[220px]';

/**
 * Product tile used by the cart rails, their "View All" pages, the wishlist and the
 * category landing rows. It is the shared MithilaProductCard (identical size and
 * spacing to Home) — only the data mapping lives here.
 *
 * `currentTab` shows a small note when the product sells in another tab's cart.
 * `children` are placed inside the image (e.g. the wishlist remove button).
 * `action` replaces the Add / qty control (e.g. "Move to cart").
 */
const RailCard = ({ item, onOpen, currentTab, className = RAIL_CARD_WIDTH, children, action = null, hideHeart = false, note: noteOverride = null, detailExtra = null, frameTab = null }) => {
  const { productCardFrames } = usePublicConfig();
  const out = item.stock !== undefined && item.stock !== null && Number(item.stock) <= 0;
  const otherTab = currentTab && item.marketplaceTab && item.marketplaceTab !== currentTab ? TAB_LABEL[item.marketplaceTab] : null;
  // `w-full` (grids) must not be capped; fixed widths (rails) must not shrink in a flex row.
  const sizing = className.includes('w-full') ? className : `flex-shrink-0 ${className}`;

  return (
    <div data-testid="rail-card" className={`${sizing} flex flex-col`}>
      <MithilaProductCard
        product={item}
        title={item.name || item.title}
        note={noteOverride || (otherTab ? `From ${otherTab}` : null)}
        detailExtra={detailExtra}
        // A card shown for another section (Saved for Later of Quick Shop, viewed from anywhere) wears THAT section's frame.
        {...(frameTab ? { frame: (productCardFrames?.[TAB_TO_FLOW[frameTab]]?.enabled ? productCardFrames[TAB_TO_FLOW[frameTab]] : null) } : {})}
        outOfStock={out}
        action={action}
        imageOverlay={children}
        hideHeart={hideHeart}
        onOpen={onOpen}
      />
    </div>
  );
};

export default RailCard;
