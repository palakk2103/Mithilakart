import React, { useState, useCallback } from 'react';
import { Minus, Plus } from 'lucide-react';
import toast from 'react-hot-toast';

import useTabTheme from '../../../../shared/hooks/useTabTheme';
import { usePublicConfig } from '../../../../shared/config/publicConfig';
import AddToCartButton, { AddButton } from './AddToCartButton';
import {
  getMarketplaceTab,
  updateCartItemQuantity,
  removeCartItemById,
} from '../../utils/cartUtils';
import { useCartItemEntry } from '../../utils/cartSnapshotStore';
import { isSoldOut } from '../../utils/stock';
import { useStockAlertText } from '../../../../shared/config/publicConfig';

const FLOW_TO_TAB = {
  mithilakart: 'mithilakart',
  quickshop: 'quick_shop',
  quick_shop: 'quick_shop',
  mithilak: 'mithilak',
  freshgrocery: 'groceries_fresh',
  fresh_grocery: 'groceries_fresh',
};

/**
 * "Add" when the product is not in the cart, otherwise − qty +.
 * Supports optional custom `onAdd`, `disabled`, and `disabledLabel`.
 */
const CartQtyControl = ({
  product,
  className = '',
  disabled = false,
  disabledLabel = undefined,
  onAdd = null,
  commerceFlow = undefined,
}) => {
  const { primaryHex, activeFlow } = useTabTheme();
  const { soldOutText } = useStockAlertText();
  const { shopStatus } = usePublicConfig();
  const resolvedTab = product?.marketplaceTab || product?.product?.marketplaceTab || FLOW_TO_TAB[commerceFlow || product?.commerceFlow || activeFlow] || getMarketplaceTab();
  const closedStatus = shopStatus?.[resolvedTab];
  const isClosed = closedStatus?.open === false;
  const { item, qty } = useCartItemEntry(product, resolvedTab);
  const [busy, setBusy] = useState(false);

  const change = useCallback(async (e, delta) => {
    e.stopPropagation();
    e.preventDefault();
    if (isClosed) {
      toast.error(closedStatus?.message || 'Closed right now. Orders open again at 6:00 AM.');
      return;
    }
    if (busy || !item) return;
    setBusy(true);
    try {
      if (delta < 0 && qty <= 1) await removeCartItemById(item, resolvedTab);
      else await updateCartItemQuantity({ ...item, marketplaceTab: resolvedTab }, delta);
    } catch (err) {
      toast.error(err?.message || 'Could not update the cart');
    } finally {
      setBusy(false);
    }
  }, [busy, item, qty, resolvedTab, isClosed, closedStatus]);

  const soldOut = !qty && isSoldOut(product);
  if (isClosed || disabled || soldOut) {
    return (
      <AddButton
        disabled
        label={isClosed ? 'Closed' : soldOut ? soldOutText : disabledLabel}
        className={className}
      />
    );
  }

  if (!qty) {
    if (onAdd) {
      return <AddButton onClick={onAdd} className={className} />;
    }
    return <AddToCartButton product={product} commerceFlow={commerceFlow} stepper={false} className={className} />;
  }

  return (
    <div
      onClick={(e) => { e.stopPropagation(); e.preventDefault(); }}
      className={`w-full h-8 flex items-center justify-between rounded-lg text-white font-bold text-[12px] md:text-[13px] ${busy ? 'opacity-70' : ''} ${className}`}
      style={{ backgroundColor: primaryHex }}
    >
      <button type="button" aria-label="Decrease quantity" disabled={busy} onClick={(e) => change(e, -1)} className="h-full px-2 flex items-center cursor-pointer">
        <Minus size={14} strokeWidth={3} />
      </button>
      <span aria-live="polite">{qty}</span>
      <button type="button" aria-label="Increase quantity" disabled={busy} onClick={(e) => change(e, 1)} className="h-full px-2 flex items-center cursor-pointer">
        <Plus size={14} strokeWidth={3} />
      </button>
    </div>
  );
};

export default React.memo(CartQtyControl);
