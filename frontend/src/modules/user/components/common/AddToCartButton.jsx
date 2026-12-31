import React, { useState, useCallback } from 'react';
import { Minus, Plus } from 'lucide-react';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';

import useTabTheme from '../../../../shared/hooks/useTabTheme';
import { usePublicConfig } from '../../../../shared/config/publicConfig';
import { addProductToCart, updateCartItemQuantity, removeCartItemById } from '../../utils/cartUtils';
import { useCartItemEntry } from '../../utils/cartSnapshotStore';
import { isSoldOut } from '../../utils/stock';
import NotifyMeButton from './NotifyMeButton';

/**
 * Shared "ADD" button for product cards that only link to the product page.
 *
 * variant:
 *  - "outline" (default): full-width outlined ADD button, quick-commerce style
 *  - "solid": full-width filled ADD button
 *  - "icon": small round "+" button (for tight cards)
 *
 * `product` may be any of the card shapes used in the app; only the id (or
 * productId / listingId) is required for the cart call.
 */
/**
 * Presentational Add button shared by every product card in all four tabs.
 * Outlined style with a subtle inner hairline, coloured from the active tab theme;
 * fixed height/typography so all cards align. Behaviour (cart calls) stays with the caller.
 */
export const ADD_BUTTON_CLASS =
  'w-full h-8 px-3 inline-flex items-center justify-center rounded-lg whitespace-nowrap ' +
  'border-[1.5px] bg-white text-[12px] md:text-[13px] font-bold leading-none ' +
  'active:scale-[0.97] transition-all duration-150 ' +
  'focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 ' +
  'disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100';

export const AddButton = ({ onClick, disabled = false, loading = false, label, className = '', style, ...rest }) => {
  const { t } = useTranslation();
  const { primaryHex } = useTabTheme();
  const [hover, setHover] = useState(false);
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      className={`${ADD_BUTTON_CLASS} ${className}`}
      style={{
        borderColor: primaryHex,
        color: primaryHex,
        '--tw-ring-color': primaryHex,
        backgroundColor: hover && !disabled && !loading ? `${primaryHex}14` : '#fff',
        boxShadow: `inset 0 0 0 2px #fff, inset 0 0 0 3px ${primaryHex}4D`,
        ...style,
      }}
      {...rest}
    >
      {label || t('auto.add', { defaultValue: 'Add' })}
    </button>
  );
};

const FLOW_TO_TAB = {
  mithilakart: 'mithilakart',
  quickshop: 'quick_shop',
  quick_shop: 'quick_shop',
  mithilak: 'mithilak',
  freshgrocery: 'groceries_fresh',
  fresh_grocery: 'groceries_fresh',
};

const AddToCartButton = ({ product, variant = 'outline', className = '', commerceFlow, label, stepper = true }) => {
  const { t } = useTranslation();
  const { activeFlow, primaryBg, primaryText, primaryBorder, primaryHex } = useTabTheme();
  const { shopStatus } = usePublicConfig();
  const [busy, setBusy] = useState(false);

  const rawTab = product?.marketplaceTab || product?.product?.marketplaceTab;
  const resolvedTab = rawTab || FLOW_TO_TAB[commerceFlow || product?.commerceFlow || activeFlow] || 'mithilakart';
  const closedStatus = shopStatus?.[resolvedTab];
  const isClosed = closedStatus?.open === false;
  const { item: cartItem, qty } = useCartItemEntry(product, resolvedTab);

  const changeQty = useCallback(async (e, delta) => {
    e.stopPropagation();
    e.preventDefault();
    if (isClosed) {
      toast.error(closedStatus?.message || 'Closed right now. Orders open again at 6:00 AM.');
      return;
    }
    if (busy || !cartItem) return;
    setBusy(true);
    try {
      if (delta < 0 && qty <= 1) await removeCartItemById(cartItem, resolvedTab);
      else await updateCartItemQuantity({ ...cartItem, marketplaceTab: resolvedTab }, delta);
    } catch (err) {
      toast.error(err?.message || 'Could not update the cart');
    } finally {
      setBusy(false);
    }
  }, [busy, cartItem, qty, resolvedTab, isClosed, closedStatus]);

  const handleAdd = useCallback(async (e) => {
    e.stopPropagation();
    e.preventDefault();
    if (isClosed) {
      toast.error(closedStatus?.message || 'Closed right now. Orders open again at 6:00 AM.');
      return;
    }
    if (busy || !product) return;
    setBusy(true);
    try {
      const raw = product.product && typeof product.product === 'object' ? product.product : {};
      await addProductToCart({
        ...raw,
        ...product,
        id: product.productId || product.id || raw._id || raw.id,
        productId: product.productId || raw._id || raw.id || product.id,
        listingId: product.listingId || raw.listingId,
        marketplaceTab: product.marketplaceTab || raw.marketplaceTab,
        price: product.price ?? raw.price,
        name: product.name || product.title || raw.name,
        image: product.image || product.img || raw.image,
      }, 1, commerceFlow || product.commerceFlow || undefined);
      toast.success(t('common.addedToCart', { name: product.name || product.title || '' }));
    } catch (err) {
      // Logged-out shoppers are already being sent to /login; no second toast.
      if (err?.code !== 'LOGIN_REQUIRED') toast.error(err?.message || t('common.couldNotAddToCart'));
    } finally {
      setBusy(false);
    }
  }, [product, busy, isClosed, closedStatus, commerceFlow, t]);

  // Sold out: the same "Notify Me" as on the product page, also while the shop is closed.
  if (!qty && isSoldOut(product)) return <NotifyMeButton product={product} size={variant === 'outline' ? 'card' : variant} className={className} />;
  const text = isClosed ? 'Closed' : (label || t('auto.add', { defaultValue: 'ADD' }));

  if (stepper && qty > 0 && !isClosed && variant !== 'icon') {
    return (
      <div
        onClick={(e) => { e.stopPropagation(); e.preventDefault(); }}
        className={`w-full h-8 flex items-center justify-between rounded-lg text-white font-bold text-[12px] md:text-[13px] ${busy ? 'opacity-70' : ''} ${className}`}
        style={{ backgroundColor: primaryHex }}
      >
        <button type="button" aria-label="Decrease quantity" disabled={busy} onClick={(e) => changeQty(e, -1)} className="h-full px-2 flex items-center cursor-pointer">
          <Minus size={14} strokeWidth={3} />
        </button>
        <span aria-live="polite">{qty}</span>
        <button type="button" aria-label="Increase quantity" disabled={busy} onClick={(e) => changeQty(e, 1)} className="h-full px-2 flex items-center cursor-pointer">
          <Plus size={14} strokeWidth={3} />
        </button>
      </div>
    );
  }

  if (variant === 'icon') {
    return (
      <button
        type="button"
        onClick={handleAdd}
        disabled={busy || isClosed}
        aria-label={text}
        className={`w-7 h-7 rounded-full flex items-center justify-center text-white ${primaryBg} shadow-sm active:scale-90 transition-transform disabled:opacity-50 disabled:cursor-not-allowed flex-shrink-0 ${className}`}
      >
        <Plus size={15} strokeWidth={3} />
      </button>
    );
  }

  if (variant === 'solid') {
    return (
      <button
        type="button"
        onClick={handleAdd}
        disabled={busy || isClosed}
        className={`w-full py-1.5 rounded-lg text-[11px] font-black uppercase tracking-wide text-white ${primaryBg} active:scale-95 transition-transform disabled:opacity-50 disabled:cursor-not-allowed ${className}`}
      >
        {text}
      </button>
    );
  }

  return <AddButton onClick={handleAdd} disabled={isClosed} loading={busy} label={isClosed ? 'Closed' : label} className={className} />;
};

export default React.memo(AddToCartButton);
