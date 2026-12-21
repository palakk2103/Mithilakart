import React from 'react';
import ShopClosedCard from './ShopClosedCard';

/**
 * Replaces a closed section's browse page (landing, categories, lists). The header's tab switcher and the
 * bottom navigation stay usable, so the shopper can go to an open section or to the cart / orders.
 */
const ShopClosedGate = ({ status }) => (
  <div className="w-full py-2" data-testid="shop-closed-gate">
    <ShopClosedCard status={status} />
    <p className="mx-6 mt-1 mb-6 text-center text-[12.5px] font-semibold text-slate-500">
      Other sections may still be open: pick one from the tabs above. Your cart and orders are always available below.
    </p>
  </div>
);

export default ShopClosedGate;
