import React, { useState, useMemo, useEffect } from 'react';
import {
  Trash2, Share2, ChevronRight,
  X, Check, AlertTriangle, Copy, MessageCircle, ExternalLink, ShoppingCart
} from 'lucide-react';
import { formatPrice } from '../../../../shared/utils/priceFormatter';
import { CouponOffers, AppliedStrip } from './CheckoutExtras';
import { handleImageError } from '../../../../shared/utils/imageUtils';
import { cartMenuIcon } from '../../../../shared/utils/cartMenuIcons';
import { useStockAlertText } from '../../../../shared/config/publicConfig';

export const CART_TAB_LABELS = {
  mithilakart: 'Mithilakart',
  mithilak: 'Mithilak',
  quick_shop: 'Quick Shop',
  groceries_fresh: 'Fresh & Groceries',
};

/** Icon tile colours per menu row (soft tinted square, like the client's reference). */
const MENU_TONES = {
  wishlist: 'bg-rose-50 text-rose-500 border-rose-100',
  saved_items: 'bg-violet-50 text-violet-600 border-violet-100',
  merge: 'bg-sky-50 text-sky-600 border-sky-100',
  save_later: 'bg-emerald-50 text-emerald-600 border-emerald-100',
  move_all_wishlist: 'bg-indigo-50 text-indigo-600 border-indigo-100',
  clear: 'bg-rose-50 text-rose-600 border-rose-100',
  coupon: 'bg-orange-50 text-orange-500 border-orange-100',
  price_drop: 'bg-blue-50 text-blue-600 border-blue-100',
  back_in_stock: 'bg-violet-50 text-violet-600 border-violet-100',
  share: 'bg-cyan-50 text-cyan-600 border-cyan-100',
  download_pdf: 'bg-teal-50 text-teal-600 border-teal-100',
  help: 'bg-blue-50 text-blue-700 border-blue-100',
  policy: 'bg-amber-50 text-amber-600 border-amber-100',
};

const MenuIcon = ({ tone, children }) => (
  <span className={`w-9 h-9 rounded-xl border flex items-center justify-center flex-shrink-0 ${tone}`}>{children}</span>
);

/**
 * The menu as shipped; used until the admin's menu (platform setting `cartMenu`) has loaded.
 * Same shape the server sends: groups of rows with enabled / label / sub / icon.
 */
export const FALLBACK_CART_MENU = {
  enabled: true,
  title: 'Cart Options',
  groups: [
    { key: 'personal', title: 'PERSONAL COLLECTION', items: [
      { key: 'wishlist', enabled: true, label: 'My Wishlist', sub: 'View saved items from all carts', icon: 'heart' },
      { key: 'saved_items', enabled: true, label: 'Saved for Later', sub: 'View items saved for later purchase', icon: 'bookmark' },
    ] },
    { key: 'management', title: 'CART MANAGEMENT', items: [
      { key: 'merge', enabled: true, label: 'Merge Other Carts', sub: 'Combine selected carts', icon: 'refresh' },
      { key: 'save_later', enabled: true, label: 'Save Cart for Later', sub: 'Keep current or merged cart for future', icon: 'bookmark' },
      { key: 'move_all_wishlist', enabled: true, label: 'Move All to Wishlist', sub: 'Save all items from selected cart', icon: 'gift' },
      { key: 'clear', enabled: true, label: 'Clear Cart', sub: 'Remove all items from selected cart', icon: 'trash' },
    ] },
    { key: 'offers', title: 'OFFERS & ALERTS', items: [
      { key: 'coupon', enabled: true, label: 'Apply Coupon', sub: 'Get additional discounts', icon: 'tag' },
      { key: 'price_drop', enabled: true, label: 'Price Drop Alerts', sub: 'Get notified when prices decrease', icon: 'trending_down' },
      { key: 'back_in_stock', enabled: true, label: 'Back in Stock Alerts', sub: 'Get notified when products are available', icon: 'bell' },
    ] },
    { key: 'share', title: 'SHARE & DOWNLOAD', items: [
      { key: 'share', enabled: true, label: 'Share Cart', sub: 'Share shopping list with family and friends', icon: 'share' },
      { key: 'download_pdf', enabled: true, label: 'Download Shopping List', sub: 'Download cart items as PDF', icon: 'download' },
    ] },
    { key: 'help', title: 'HELP & POLICY', items: [
      { key: 'help', enabled: true, label: 'Help & Support', sub: 'Get assistance with your cart and orders', icon: 'help' },
      { key: 'policy', enabled: true, label: 'Return & Cancellation Policy', sub: 'Know our return and cancellation terms', icon: 'file_text' },
    ] },
    { key: 'bottom', title: '', items: [
      { key: 'continue_shopping', enabled: true, label: 'Continue Shopping', sub: 'Explore more products', icon: 'shopping_bag' },
      { key: 'exit_cart', enabled: true, label: 'Exit Cart', sub: 'Return to MithilaKart Home', icon: 'log_out' },
    ] },
  ],
};

const PINNED_TONES = { continue_shopping: 'bg-emerald-50 text-emerald-600 border-emerald-100', exit_cart: 'bg-indigo-50 text-indigo-700 border-indigo-100' };

/**
 * 3-dot Cart Options menu: themed header + section bands, coloured icon tiles, pinned Continue/Exit.
 * Which rows show, their order, text and icons come from `menu` (admin: Cart 3-dots Menu).
 */
export const CartOptionsMenu = ({
  open,
  onClose,
  accentHex,
  menu = FALLBACK_CART_MENU,
  dynamicLinks = [],
  onSelect,
  disabledKeys = {},
}) => {
  if (!open) return null;

  const allGroups = menu?.groups?.length ? menu.groups : FALLBACK_CART_MENU.groups;
  const shown = (g) => g.items.filter((it) => it.enabled !== false);
  const groups = allGroups.filter((g) => g.key !== 'bottom' && shown(g).length);
  const pinned = (allGroups.find((g) => g.key === 'bottom')?.items || []).filter((it) => it.enabled !== false);

  // Section band follows the tab theme: a light wash of the accent with a darkened accent label.
  const bandStyle = { background: `${accentHex}22`, color: `color-mix(in srgb, ${accentHex} 55%, #000)` };
  const row = 'w-full px-3.5 py-2.5 flex items-center gap-3 hover:bg-slate-50 active:bg-slate-100 text-left transition-colors';

  return (
    <div className="fixed inset-0 z-[1100] bg-black/35 flex justify-end items-start pt-14 px-3" onClick={onClose}>
      <div
        className="w-full max-w-[330px] bg-white rounded-2xl shadow-2xl border overflow-hidden max-h-[86vh] flex flex-col"
        style={{ borderColor: `${accentHex}55` }}
        onClick={(e) => e.stopPropagation()}
        role="menu"
        aria-label="Cart Options"
        data-testid="cart-options-menu"
      >
        <div className="px-4 py-3 text-white flex items-center justify-between" style={{ background: accentHex }}>
          <span className="flex items-center gap-2 text-[16px] font-extrabold tracking-tight">
            <ShoppingCart size={19} strokeWidth={2.5} /> {menu?.title || 'Cart Options'}
          </span>
          <button type="button" onClick={onClose} aria-label="Close options" className="p-1 rounded-full hover:bg-white/20">
            <X size={18} />
          </button>
        </div>

        <div className="overflow-y-auto">
          {groups.map((g) => (
            <div key={g.key}>
              <p className="px-3.5 py-1.5 text-[10.5px] font-extrabold tracking-wider uppercase" style={bandStyle}>
                {g.title}
              </p>
              <div className="divide-y divide-slate-100">
                {shown(g).map(({ key, label, sub, icon }) => {
                  const Icon = cartMenuIcon(icon);
                  const disabledMsg = disabledKeys[key];
                  return (
                    <button
                      key={key}
                      type="button"
                      role="menuitem"
                      data-menu-key={key}
                      disabled={Boolean(disabledMsg)}
                      aria-disabled={Boolean(disabledMsg)}
                      onClick={() => { if (disabledMsg) return; onClose(); onSelect(key); }}
                      className={`${row} ${disabledMsg ? 'opacity-45 cursor-not-allowed hover:bg-transparent active:bg-transparent' : ''}`}
                    >
                      <MenuIcon tone={MENU_TONES[key]}><Icon size={18} strokeWidth={2.2} /></MenuIcon>
                      <div className="flex-1 min-w-0">
                        <p className="text-[13.5px] font-bold text-slate-900 leading-tight">{label}</p>
                        {(disabledMsg || sub) && <p className="text-[11px] text-slate-500 leading-tight mt-0.5 truncate">{disabledMsg || sub}</p>}
                      </div>
                      <ChevronRight size={16} className="text-slate-400 flex-shrink-0" />
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          {dynamicLinks.length > 0 && (
            <div>
              <p className="px-3.5 py-1.5 text-[10.5px] font-extrabold tracking-wider uppercase" style={bandStyle}>
                QUICK LINKS
              </p>
              <div className="divide-y divide-slate-100">
                {dynamicLinks.map((lnk, idx) => (
                  <button key={`${lnk.label}-${idx}`} type="button" role="menuitem" onClick={() => { onClose(); onSelect('dynamic_link', lnk); }} className={row}>
                    <span className="w-9 h-9 rounded-xl border flex items-center justify-center flex-shrink-0" style={{ background: `${accentHex}18`, borderColor: `${accentHex}33`, color: accentHex }}>
                      <ExternalLink size={17} />
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="text-[13.5px] font-bold text-slate-900 leading-tight truncate">{lnk.label}</p>
                      {lnk.subtitle && <p className="text-[11px] text-slate-500 truncate">{lnk.subtitle}</p>}
                    </div>
                    <ChevronRight size={16} className="text-slate-400 flex-shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          )}


          {/* Pinned actions: a tinted box, like the reference */}
          {pinned.length > 0 && (
            <div className="p-2.5 space-y-2" style={{ background: `${accentHex}14` }}>
              {pinned.map(({ key, label, sub, icon }) => {
                const Icon = cartMenuIcon(icon);
                return (
                  <button
                    key={key}
                    type="button"
                    role="menuitem"
                    data-menu-key={key}
                    onClick={() => { onClose(); onSelect(key); }}
                    className="w-full px-3 py-2.5 rounded-xl bg-white border flex items-center gap-3 text-left active:scale-[0.99] transition-transform"
                    style={{ borderColor: `${accentHex}40` }}
                  >
                    <MenuIcon tone={PINNED_TONES[key] || 'bg-slate-50 text-slate-600 border-slate-100'}><Icon size={18} strokeWidth={2.2} /></MenuIcon>
                    <div className="flex-1 min-w-0">
                      <p className="text-[13.5px] font-bold text-slate-900 leading-tight">{label}</p>
                      {sub && <p className="text-[11px] text-slate-500 leading-tight">{sub}</p>}
                    </div>
                    <ChevronRight size={16} className="text-slate-400" />
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

/** Merge Other Carts selection + Confirm Cart Merge modal (matches 9e6bd333.jpg + 4fa151e5.jpg). */
export const MergeCartsModal = ({
  open,
  onClose,
  activeTab,
  activeCount,
  otherTabs,
  initialSelected,
  accentHex,
  onConfirmMerge,
}) => {
  const [selected, setSelected] = useState(initialSelected || []);
  const [step, setStep] = useState('select'); // 'select' | 'confirm'
  const [allowStandardConvert, setAllowStandardConvert] = useState(true);

  useEffect(() => {
    if (open) {
      setSelected(initialSelected || []);
      setStep('select');
    }
  }, [open, initialSelected]);

  if (!open) return null;

  const toggle = (tab) => {
    setSelected((prev) => (prev.includes(tab) ? prev.filter((t) => t !== tab) : [...prev, tab]));
  };

  const addedProductsCount = otherTabs
    .filter((o) => selected.includes(o.tab))
    .reduce((sum, o) => sum + o.count, 0);
  const combinedCount = activeCount + addedProductsCount;
  const hasQuickTabSelected = selected.some((t) => t === 'quick_shop' || t === 'groceries_fresh');

  return (
    <div className="fixed inset-0 z-[1200] bg-black/55 flex items-end sm:items-center justify-center p-3 sm:p-4" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="bg-white rounded-3xl w-full max-w-md p-5 sm:p-6 shadow-2xl space-y-4 max-h-[88vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        {step === 'select' ? (
          <>
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-[18px] font-extrabold text-slate-900">Merge Other Carts</h3>
                <p className="text-[12.5px] text-slate-500 mt-0.5">Select which carts you want to combine with your current cart.</p>
              </div>
              <button type="button" onClick={onClose} className="p-1.5 rounded-full text-slate-400 hover:bg-slate-100"><X size={18} /></button>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/70 flex items-center justify-between">
              <div>
                <p className="text-[14px] font-extrabold text-slate-900">Current Cart: {CART_TAB_LABELS[activeTab] || activeTab}</p>
                <p className="text-[12px] text-slate-500">{activeCount} products</p>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700 text-[11px] font-bold">Active</span>
            </div>

            {otherTabs.length === 0 ? (
              <p className="text-[13px] text-slate-500 py-4 text-center">No other carts with items available to merge.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {otherTabs.map((o) => {
                  const checked = selected.includes(o.tab);
                  return (
                    <button
                      key={o.tab}
                      type="button"
                      onClick={() => toggle(o.tab)}
                      className="w-full py-3 flex items-center justify-between text-left"
                    >
                      <div>
                        <p className="text-[14px] font-bold text-slate-900">{o.label}</p>
                        <p className="text-[12px] text-slate-500">{o.count} products</p>
                      </div>
                      <span
                        className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition-colors ${checked ? 'border-transparent text-white' : 'border-slate-300 bg-white'}`}
                        style={checked ? { background: accentHex } : undefined}
                      >
                        {checked && <Check size={14} strokeWidth={3} />}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="border-t border-slate-100 pt-3 space-y-1.5 text-[13.5px]">
              <div className="flex justify-between font-bold text-slate-800">
                <span>Selected carts</span>
                <span>{selected.length}</span>
              </div>
              <div className="flex justify-between font-extrabold text-slate-900">
                <span>Combined product count</span>
                <span className="text-emerald-600">{combinedCount}</span>
              </div>
            </div>

            <div className="flex gap-2.5 pt-1">
              {initialSelected?.length > 0 && (
                <button
                  type="button"
                  onClick={() => { onConfirmMerge([], allowStandardConvert); onClose(); }}
                  className="px-4 h-11 rounded-full border border-rose-200 text-rose-600 text-[12.5px] font-bold"
                >
                  Revert Merge
                </button>
              )}
              <button
                type="button"
                disabled={selected.length === 0}
                onClick={() => setStep('confirm')}
                className="flex-1 h-11 rounded-full text-white text-[13.5px] font-bold disabled:opacity-40"
                style={{ background: accentHex }}
              >
                Review Merge
              </button>
            </div>
          </>
        ) : (
          <>
            <h3 className="text-[18px] font-extrabold text-slate-900">Confirm Cart Merge</h3>
            <p className="text-[13.5px] text-slate-700">
              You are combining {selected.length} selected {selected.length === 1 ? 'cart' : 'carts'} into your{' '}
              <span className="font-bold">{CART_TAB_LABELS[activeTab] || activeTab}</span> cart.
            </p>
            <ul className="list-disc pl-5 space-y-1.5 text-[13px] text-slate-700">
              <li>{combinedCount} products will be included.</li>
              <li>Cart-specific offers and coupons will be recalculated.</li>
              <li>Delivery, handling, packaging, surge charges &amp; taxes will be recalculated based on the combined cart.</li>
              <li>Your original cart chips will remain available until checkout.</li>
            </ul>
            {hasQuickTabSelected && (
              <label className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-50 border border-amber-200 text-[12px] text-amber-900 cursor-pointer">
                <input
                  type="checkbox"
                  checked={allowStandardConvert}
                  onChange={(e) => setAllowStandardConvert(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  Allow switching Quick/Fresh delivery items to Standard Delivery if combined with standard items (uncheck to skip quick-only items).
                </span>
              </label>
            )}
            <p className="text-[11.5px] text-slate-500">You can review or revert the combined cart before placing your order.</p>
            <div className="flex gap-2.5 pt-1">
              <button type="button" onClick={() => setStep('select')} className="flex-1 h-11 rounded-xl border border-slate-300 text-[13px] font-bold text-slate-700">
                Cancel
              </button>
              <button
                type="button"
                onClick={() => { onConfirmMerge(selected, allowStandardConvert); onClose(); }}
                className="flex-1 h-11 rounded-xl text-white text-[13px] font-bold"
                style={{ background: accentHex }}
              >
                Confirm Merge
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

/** Clear Cart / Move All to Wishlist confirmation modal (matches 334b63d0.png). */
export const CartBulkConfirmModal = ({
  open,
  mode, // 'clear' | 'move_wishlist'
  itemCount,
  currentCount,
  isMerged,
  accentHex = '#3E5A44',
  onClose,
  onConfirm, // (scope: 'current' | 'merged') => void
}) => {
  const [scope, setScope] = useState('current');

  useEffect(() => {
    if (open) setScope('current');
  }, [open]);

  if (!open) return null;
  const isClear = mode === 'clear';
  const activeScope = isMerged ? scope : 'current';
  const displayCount = activeScope === 'merged' ? itemCount : (currentCount ?? itemCount);
  const countLabel = `${displayCount} product${displayCount === 1 ? '' : 's'}`;

  return (
    <div className="fixed inset-0 z-[1200] bg-black/55 flex items-center justify-center p-4" role="dialog" aria-modal="true" onClick={onClose}>
      <div
        className="bg-white rounded-2xl w-full max-w-sm p-5 shadow-2xl space-y-4 border"
        style={{ borderColor: `${accentHex}33` }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 text-slate-900">
          <AlertTriangle size={20} className={isClear ? 'text-rose-600' : ''} style={isClear ? undefined : { color: accentHex }} />
          <h3 className="text-[17px] font-extrabold">{isClear ? 'Clear Cart?' : 'Move All to Wishlist?'}</h3>
        </div>
        <p className="text-[13.5px] text-slate-600 leading-snug">
          {isClear
            ? `Are you sure you want to remove all ${countLabel} from ${activeScope === 'merged' ? 'your entire merged collection' : 'your current cart'}? This action cannot be undone.`
            : `Move all ${countLabel} to your Wishlist? These products will be removed from ${activeScope === 'merged' ? 'your entire merged collection' : 'your current cart'}.`}
        </p>
        {isMerged && (
          <div className="space-y-2 pt-1 text-[12.5px]">
            <label
              className="flex items-center gap-2 p-2.5 rounded-xl border cursor-pointer transition-colors"
              style={scope === 'current' ? { borderColor: accentHex, background: `${accentHex}0f` } : { borderColor: '#e2e8f0' }}
            >
              <input type="radio" name="bulk-scope" checked={scope === 'current'} onChange={() => setScope('current')} style={{ accentColor: accentHex }} />
              <span className="font-semibold text-slate-800">{isClear ? 'Clear current cart only.' : 'Move current cart products only.'}</span>
            </label>
            <label
              className="flex items-center gap-2 p-2.5 rounded-xl border cursor-pointer transition-colors"
              style={scope === 'merged' ? { borderColor: accentHex, background: `${accentHex}0f` } : { borderColor: '#e2e8f0' }}
            >
              <input type="radio" name="bulk-scope" checked={scope === 'merged'} onChange={() => setScope('merged')} style={{ accentColor: accentHex }} />
              <span className="font-semibold text-slate-800">{isClear ? 'Clear entire merged collection.' : 'Move all merged products.'}</span>
            </label>
          </div>
        )}
        <div className="flex gap-2.5 pt-1">
          <button type="button" onClick={onClose} className="flex-1 h-11 rounded-xl border border-slate-300 text-[13.5px] font-bold text-slate-800 hover:bg-slate-50">
            {isClear ? 'Keep Cart' : 'Cancel'}
          </button>
          <button
            type="button"
            onClick={() => onConfirm(activeScope)}
            className={`flex-1 h-11 rounded-xl border text-[13.5px] font-bold transition-colors ${isClear ? 'border-rose-400 text-rose-700 bg-white hover:bg-rose-50' : 'text-white'}`}
            style={isClear ? undefined : { background: accentHex, borderColor: accentHex }}
          >
            {isClear ? 'Clear Cart' : 'Move All'}
          </button>
        </div>
      </div>
    </div>
  );
};

/** Save Cart for Later + Saved Carts list modal. */
export const SaveCartModal = ({
  open,
  onClose,
  isMerged,
  savedCarts,
  accentHex,
  onSaveCurrent,
  onSaveMerged,
  onRestore,
  onDelete,
}) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[1200] bg-black/55 flex items-end sm:items-center justify-center p-3 sm:p-4" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="bg-white rounded-3xl w-full max-w-md p-5 shadow-2xl space-y-4 max-h-[86vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h3 className="text-[17px] font-extrabold text-slate-900">Save Cart for Later</h3>
          <button type="button" onClick={onClose} className="p-1.5 rounded-full text-slate-400 hover:bg-slate-100"><X size={18} /></button>
        </div>
        <div className="flex flex-col gap-2">
          <button type="button" onClick={onSaveCurrent} className="w-full h-11 rounded-xl text-white text-[13px] font-bold" style={{ background: accentHex }}>
            Save Current Cart for Later
          </button>
          {isMerged && (
            <button type="button" onClick={onSaveMerged} className="w-full h-11 rounded-xl border-2 text-[13px] font-bold" style={{ borderColor: accentHex, color: accentHex }}>
              Save Merged Cart for Later
            </button>
          )}
        </div>
        <div className="border-t border-slate-100 pt-3">
          <h4 className="text-[12px] font-extrabold uppercase tracking-wider text-slate-500 mb-2">Saved Carts ({savedCarts.length})</h4>
          {savedCarts.length === 0 ? (
            <p className="text-[12.5px] text-slate-500 py-3 text-center">No saved carts yet.</p>
          ) : (
            <div className="space-y-2.5">
              {savedCarts.map((sc) => (
                <div key={sc.id} className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[13px] font-bold text-slate-900 truncate">{sc.title}</p>
                      <p className="text-[11px] text-slate-500">{sc.items.length} products · Saved {new Date(sc.savedAt).toLocaleDateString()}</p>
                    </div>
                    <button type="button" onClick={() => onDelete(sc.id)} className="text-rose-500 p-1.5 rounded-lg hover:bg-rose-50" aria-label="Delete saved cart">
                      <Trash2 size={15} />
                    </button>
                  </div>
                  <button type="button" onClick={() => onRestore(sc)} className="w-full h-9 rounded-lg text-white text-[12px] font-bold" style={{ background: accentHex }}>
                    Restore Cart (Recheck Stock & Price)
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

/** Apply Coupon Modal from Cart 3-dot menu. */
export const CartCouponModal = ({
  open,
  onClose,
  subtotal,
  appliedCode,
  couponMessage,
  accentHex,
  onApply,
  onRemove,
}) => {
  const [code, setCode] = useState('');
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[1200] bg-black/55 flex items-end sm:items-center justify-center p-3 sm:p-4" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="bg-white rounded-3xl w-full max-w-md p-5 shadow-2xl space-y-3 max-h-[85vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h3 className="text-[17px] font-extrabold text-slate-900">Apply Coupon</h3>
          <button type="button" onClick={onClose} className="p-1.5 rounded-full text-slate-400 hover:bg-slate-100"><X size={18} /></button>
        </div>
        <div className="flex gap-2">
          <input
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="ENTER COUPON CODE"
            className="flex-1 h-11 border border-slate-300 rounded-xl px-3 text-[13px] font-bold uppercase outline-none"
          />
          <button
            type="button"
            onClick={() => { if (code.trim()) onApply(code.trim()); }}
            className="px-5 h-11 rounded-xl text-white text-[13px] font-bold"
            style={{ background: accentHex }}
          >
            Apply
          </button>
        </div>
        {appliedCode && couponMessage && <AppliedStrip message={couponMessage} />}
        <CouponOffers subtotal={subtotal} appliedCode={appliedCode} accentHex={accentHex} onApply={onApply} onRemove={onRemove} />
      </div>
    </div>
  );
};

/** Price Drop & Back in Stock Alerts Modal. */
export const AlertsModal = ({
  open,
  mode, // 'price_drop' | 'back_in_stock'
  onClose,
  items,
  subscribedIds,
  onToggleSubscribe,
  accentHex,
}) => {
  const stockText = useStockAlertText();
  if (!open) return null;
  const isPrice = mode === 'price_drop';
  const relevant = isPrice ? items : items.filter((i) => i.stock != null && Number(i.stock) <= 0);

  return (
    <div className="fixed inset-0 z-[1200] bg-black/55 flex items-end sm:items-center justify-center p-3 sm:p-4" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="bg-white rounded-3xl w-full max-w-md p-5 shadow-2xl space-y-4 max-h-[85vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-[17px] font-extrabold text-slate-900">{isPrice ? 'Price Drop Alerts' : 'Back in Stock Alerts'}</h3>
            <p className="text-[12px] text-slate-500 mt-0.5">
              {isPrice ? 'Receive in-app and push alerts when prices decrease.' : 'Get notified when out-of-stock products are available again.'}
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-full text-slate-400 hover:bg-slate-100"><X size={18} /></button>
        </div>
        {relevant.length === 0 ? (
          <p className="text-[13px] text-slate-500 py-6 text-center">
            {isPrice ? 'Add products to your cart to subscribe to price drop alerts.' : 'All items in your cart are currently in stock!'}
          </p>
        ) : (
          <div className="space-y-2.5">
            {relevant.map((item) => {
              const pid = String(item.productId || item.id);
              const sub = subscribedIds.includes(pid);
              return (
                <div key={pid} className="flex items-center gap-3 p-2.5 rounded-xl border border-slate-200">
                  <img src={item.image} alt="" className="w-12 h-12 rounded-lg object-contain bg-slate-50" onError={handleImageError} />
                  <div className="flex-1 min-w-0">
                    <p className="text-[13px] font-bold text-slate-900 truncate">{item.name}</p>
                    <p className="text-[12px] text-slate-600">{formatPrice(item.price)}</p>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => onToggleSubscribe(item, e.currentTarget)}
                    disabled={sub && !isPrice}
                    className={`px-3 h-9 rounded-lg text-[11.5px] font-bold ${sub ? (isPrice ? 'bg-slate-100 text-slate-700' : 'border bg-white cursor-default') : 'text-white'}`}
                    style={!sub ? { background: accentHex } : isPrice ? undefined : { color: accentHex, borderColor: accentHex }}
                  >
                    {sub ? (isPrice ? 'Subscribed ✓' : stockText.alertOnText) : isPrice ? 'Notify Drop' : stockText.buttonText}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

/** Share Cart Modal (privacy-safe: only product IDs, names, qty, prices — no PII). Short link + readable message. */
export const ShareCartModal = ({ open, onClose, shareUrl, shareText, loading = false, itemCount = 0, onCopy, onNativeShare, onDisableLink, accentHex }) => {
  if (!open) return null;
  const ready = Boolean(shareUrl) && !loading;
  const message = shareText || `Check out my MithilaKart shopping list: ${shareUrl}`;
  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';
  return (
    <div className="fixed inset-0 z-[1200] bg-black/55 flex items-end sm:items-center justify-center p-3 sm:p-4" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="bg-white rounded-3xl w-full max-w-md p-5 shadow-2xl space-y-4" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h3 className="text-[17px] font-extrabold text-slate-900">Share Cart</h3>
          <button type="button" onClick={onClose} className="p-1.5 rounded-full text-slate-400 hover:bg-slate-100"><X size={18} /></button>
        </div>
        <p className="text-[12.5px] text-slate-600">
          Share your {itemCount > 0 ? `${itemCount}-item ` : ''}shopping list without exposing your address, payment details, or personal account info.
        </p>
        <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center gap-2" data-testid="share-link-box">
          <input
            readOnly
            aria-label="Share link"
            value={loading ? 'Creating your link…' : shareUrl}
            className="flex-1 min-w-0 bg-transparent text-[13px] font-semibold text-slate-800 outline-none truncate"
          />
          <button type="button" onClick={onCopy} disabled={!ready} className="px-3 h-8 rounded-lg text-white text-[11.5px] font-bold flex items-center gap-1 disabled:opacity-50" style={{ background: accentHex }}>
            <Copy size={13} /> Copy
          </button>
        </div>
        <div className={`grid gap-2.5 ${canNativeShare ? 'grid-cols-3' : 'grid-cols-2'}`}>
          <a
            href={ready ? `https://wa.me/?text=${encodeURIComponent(message)}` : undefined}
            aria-disabled={!ready}
            target="_blank"
            rel="noreferrer"
            className={`h-11 rounded-xl bg-emerald-600 text-white text-[13px] font-bold flex items-center justify-center gap-1.5 ${ready ? '' : 'opacity-50 pointer-events-none'}`}
          >
            <MessageCircle size={16} /> WhatsApp
          </a>
          <a
            href={ready ? `sms:?body=${encodeURIComponent(message)}` : undefined}
            aria-disabled={!ready}
            className={`h-11 rounded-xl border border-slate-300 text-slate-800 text-[13px] font-bold flex items-center justify-center gap-1.5 ${ready ? '' : 'opacity-50 pointer-events-none'}`}
          >
            <Share2 size={16} /> SMS
          </a>
          {canNativeShare && (
            <button
              type="button"
              onClick={onNativeShare}
              disabled={!ready}
              className="h-11 rounded-xl border-2 text-[13px] font-bold flex items-center justify-center gap-1.5 disabled:opacity-50"
              style={{ borderColor: accentHex, color: accentHex }}
            >
              <ExternalLink size={16} /> More
            </button>
          )}
        </div>
        <button type="button" onClick={onDisableLink} disabled={!ready} className="w-full text-center text-[12px] font-bold text-rose-600 hover:underline pt-1 disabled:opacity-50">
          Disable / Reset Share Link
        </button>
      </div>
    </div>
  );
};

/** Help & Support quick popup from Cart (redirects to /profile/help-center with Cart ID context). */
export const CartHelpModal = ({ open, onClose, cartId, itemCount, onContactSupport, accentHex }) => {
  if (!open) return null;
  const faqs = [
    { q: 'Why did prices or delivery fees change after merging?', a: 'Merged carts recalculate delivery, handling, surge, taxes, and coupon eligibility on the combined items.' },
    { q: 'How do I revert a merged cart?', a: 'Tap "Revert Merge" at the top of your cart or open Cart Options -> Merge Other Carts.' },
    { q: 'Are my other carts safe if I clear this cart?', a: 'Yes, each tab cart is independent and never cleared unless you confirm.' },
  ];
  return (
    <div className="fixed inset-0 z-[1200] bg-black/55 flex items-end sm:items-center justify-center p-3 sm:p-4" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="bg-white rounded-3xl w-full max-w-md p-5 shadow-2xl space-y-4 max-h-[85vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h3 className="text-[17px] font-extrabold text-slate-900">Cart Help &amp; Support</h3>
          <button type="button" onClick={onClose} className="p-1.5 rounded-full text-slate-400 hover:bg-slate-100"><X size={18} /></button>
        </div>
        <div className="space-y-2.5">
          {faqs.map((f) => (
            <div key={f.q} className="p-3 rounded-xl bg-slate-50 border border-slate-200/70">
              <p className="text-[13px] font-bold text-slate-900">{f.q}</p>
              <p className="text-[12px] text-slate-600 mt-1">{f.a}</p>
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={() => onContactSupport({ cartId, itemCount })}
          className="w-full h-11 rounded-xl text-white text-[13.5px] font-bold"
          style={{ background: accentHex }}
        >
          Contact Support / View More Details
        </button>
      </div>
    </div>
  );
};

/** Return & Cancellation Policy modal on the Cart page (matches 48a210d9.jpg). */
export const ReturnPolicyModal = ({ open, onClose, onViewFull, accentHex }) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[1200] bg-black/55 flex items-end sm:items-center justify-center p-3 sm:p-4" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="bg-white rounded-3xl w-full max-w-md p-5 sm:p-6 shadow-2xl space-y-4 max-h-[88vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h3 className="text-[17px] font-extrabold text-slate-900">Return &amp; Cancellation Policy</h3>
          <button type="button" onClick={onClose} aria-label="Close" className="p-1.5 rounded-full text-slate-500 hover:bg-slate-100"><X size={18} /></button>
        </div>
        <div className="space-y-3 text-[13px] text-slate-700">
          <div>
            <h4 className="font-extrabold text-slate-900 mb-1">1. Return Policy</h4>
            <ul className="list-disc pl-5 space-y-0.5">
              <li>Product eligibility for returns.</li>
              <li>Return time limits.</li>
              <li>Damaged, defective or incorrect product procedures.</li>
              <li>Non-returnable product categories.</li>
            </ul>
          </div>
          <div>
            <h4 className="font-extrabold text-slate-900 mb-1">2. Cancellation Policy</h4>
            <ul className="list-disc pl-5 space-y-0.5">
              <li>How to cancel an order.</li>
              <li>Cancellation deadlines.</li>
              <li>Cancellation after order processing.</li>
              <li>Refund rules for cancelled orders.</li>
            </ul>
          </div>
          <div>
            <h4 className="font-extrabold text-slate-900 mb-1">3. Refund Policy</h4>
            <ul className="list-disc pl-5 space-y-0.5">
              <li>Refund eligibility.</li>
              <li>Refund processing timelines.</li>
              <li>Original payment method or other refund methods.</li>
            </ul>
          </div>
        </div>
        <p className="text-[11.5px] text-slate-500 border-t border-slate-100 pt-3">
          Actual terms follow MithilaKart&apos;s published policies and applicable product-category rules.
        </p>
        <button type="button" onClick={onViewFull} className="w-full h-11 rounded-full text-white text-[13.5px] font-bold" style={{ background: accentHex }}>
          View Full Policy
        </button>
      </div>
    </div>
  );
};
