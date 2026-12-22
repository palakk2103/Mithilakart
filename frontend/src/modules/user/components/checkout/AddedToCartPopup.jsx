import React, { useEffect } from 'react';
import { ShoppingBag } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { create } from 'zustand';
import useVendorStore from '../../../../store/useVendorStore';

const TAB_LABEL = { mithilakart: 'Mithilakart', mithilak: 'Mithilak', quick_shop: 'Quick Shop', groceries_fresh: 'Fresh & Groceries' };
const TAB_TO_FLOW = { mithilakart: 'mithilakart', mithilak: 'mithilak', quick_shop: 'quickshop', groceries_fresh: 'freshgrocery' };

const usePopup = create(() => ({ tab: null, accentHex: null }));

/** Show "Successfully Added!" for the cart (`tab`) a "Move to cart" product went to. */
export const showAddedToCart = (tab, accentHex) => usePopup.setState({ tab, accentHex });
const close = () => usePopup.setState({ tab: null });

/**
 * Mounted once at app level, so the popup stays even when the card or section that
 * opened it disappears (its last item was just moved).
 * "View Cart" selects that cart's tab first and then opens /cart, so the cart shown is always the one
 * the product was added to.
 */
const AddedToCartPopup = () => {
  const { tab, accentHex } = usePopup();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  // Leaving the page (e.g. the phone's Back button) closes it.
  useEffect(() => { close(); }, [pathname]);
  if (!tab) return null;
  const destLabel = TAB_LABEL[tab] || 'Mithilakart';
  return (
    <div className="fixed inset-0 z-[1200] bg-black/55 flex items-center justify-center p-4" role="dialog" aria-modal="true" data-testid="destination-cart-popup" onClick={close}>
      <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl text-center space-y-4" onClick={(e) => e.stopPropagation()}>
        <div className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center text-white font-black" style={{ background: accentHex }}>
          <ShoppingBag size={22} />
        </div>
        <div>
          <h3 className="text-[17px] font-extrabold text-slate-900">Successfully Added!</h3>
          <p className="text-[13px] text-slate-600 mt-1">
            Your product has been added to your <span className="font-bold text-slate-900">{destLabel}</span> Cart.
          </p>
          <p className="inline-block mt-2.5 px-3 py-1 rounded-full bg-slate-100 text-[11.5px] font-bold text-slate-700">
            Destination Cart: {destLabel}
          </p>
        </div>
        <div className="flex gap-2.5 pt-1">
          <button
            type="button"
            onClick={close}
            className="flex-1 h-11 rounded-xl border border-slate-300 text-[13px] font-bold text-slate-700 bg-white active:scale-95"
          >
            Continue Shopping
          </button>
          <button
            type="button"
            data-testid="destination-view-cart"
            onClick={() => {
              close();
              useVendorStore.getState().setActiveFlow(TAB_TO_FLOW[tab] || 'mithilakart');
              navigate('/cart');
              // Already on /cart the route does not change, so go to the top where that cart's items are.
              window.scrollTo(0, 0);
            }}
            className="flex-1 h-11 rounded-xl text-white text-[13px] font-bold active:scale-95"
            style={{ background: accentHex }}
          >
            View Cart
          </button>
        </div>
      </div>
    </div>
  );
};

export default AddedToCartPopup;
