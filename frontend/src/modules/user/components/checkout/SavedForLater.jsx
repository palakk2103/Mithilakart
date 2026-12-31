import { useCallback, useState } from 'react';
import { CheckCircle2, ChevronRight, Clock, ShoppingCart, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import RailCard from './RailCard';
import { showAddedToCart } from './AddedToCartPopup';
import { addProductToCart, TAB_TO_COMMERCE_FLOW } from '../../utils/cartUtils';
import { removeSavedForLater } from '../../services/userApi';
import { SAVED_TAB_FLOW, SAVED_TAB_LABEL, notifySavedChanged, useSavedForLater } from '../../utils/savedForLater';
import { resolvedTabColours, useActiveTabThemes } from '../../../../shared/theme/tabThemes';
import { handleImageError } from '../../../../shared/utils/imageUtils';
import PriceTag from '../common/PriceTag';
import OfferBadge from '../common/OfferBadge';
import { useStockAlertText } from '../../../../shared/config/publicConfig';

const stockOf = (item, soldOutText) => {
  if (item.unavailable) return { text: 'Unavailable', ok: false };
  if (Number(item.stock) <= 0) return { text: soldOutText, ok: false };
  return { text: 'In Stock', ok: true };
};

export const StockBadge = ({ item, big = false }) => {
  const { soldOutText } = useStockAlertText();
  const s = stockOf(item, soldOutText);
  return (
    <span data-testid="saved-stock" className={`inline-flex items-center gap-1 rounded-full font-bold ${big ? 'px-3 py-1.5 text-[14px]' : 'px-1.5 py-0.5 text-[9.5px] md:text-[10.5px]'} ${s.ok ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>
      {s.ok && <CheckCircle2 size={big ? 17 : 10} className="fill-emerald-600 text-white" />}
      {s.text}
    </span>
  );
};

/** "Qty: 2" (plus a badge only when the product cannot be bought) shown under the price on a saved card. */
const SavedDetails = ({ item }) => (
  <div className="mt-1 flex flex-col items-start gap-1">
    <span data-testid="saved-qty" className="text-[10px] md:text-[11px] font-semibold text-slate-500">Qty: {item.quantity || 1}</span>
    {/* A sold-out card already says so on its picture. */}
    {item.unavailable ? <StockBadge item={item} /> : null}
  </div>
);

/** One saved product as the app's product card: its own section's frame, "Move to Cart" at the bottom. */
export const SavedCard = ({ item, onOpen, onMove, accentHex, className }) => {
  const blocked = item.unavailable || Number(item.stock) <= 0;
  return (
    <RailCard
      // Sold out: the card shows its badge and "Notify Me" in place of the move button.
      item={{ ...item, stock: !item.unavailable && Number(item.stock) <= 0 ? 0 : undefined }}
      onOpen={onOpen}
      frameTab={item.marketplaceTab}
      detailExtra={<SavedDetails item={item} />}
      {...(className ? { className } : {})}
      action={(
        <button
          type="button"
          data-testid="saved-move-to-cart"
          onClick={(e) => { e.stopPropagation(); onMove(item); }}
          className="w-full h-8 rounded-lg text-white text-[12px] font-bold active:scale-95 transition-transform"
          style={{ background: blocked ? '#94a3b8' : accentHex }}
        >
          {blocked ? 'View options' : 'Move to Cart'}
        </button>
      )}
    />
  );
};

/**
 * "Move Saved Item to Cart": what is being moved (picture, quantity, price, stock), which cart it goes to,
 * and the two choices - Delete it for good, or Move it into that cart.
 */
export const MoveSavedModal = ({ item, onClose, onDone }) => {
  const themes = useActiveTabThemes();
  const [busy, setBusy] = useState('');
  if (!item) return null;
  const tab = item.marketplaceTab;
  const accent = resolvedTabColours(SAVED_TAB_FLOW[tab], themes)?.primary || '#16A34A';
  const blocked = item.unavailable || Number(item.stock) <= 0;
  const qty = item.quantity || 1;
  const label = SAVED_TAB_LABEL[tab] || 'Mithilakart';

  const move = async () => {
    if (busy || blocked) return;
    setBusy('move');
    try {
      await addProductToCart({ ...item, marketplaceTab: tab }, qty, TAB_TO_COMMERCE_FLOW[tab]);
    } catch (err) {
      // Not added (stock / limit / login): it stays in Saved for Later.
      if (err?.code !== 'LOGIN_REQUIRED') toast.error(err?.message || 'Could not add this item to your cart');
      setBusy('');
      return;
    }
    try {
      await removeSavedForLater(item.productId, tab);
      showAddedToCart(tab, accent);
    } catch {
      toast.error('Added to your cart, but it could not be cleared from Saved for Later. Please delete it there.');
    }
    notifySavedChanged();
    setBusy('');
    onDone?.('moved', item);
    onClose();
  };

  const del = async () => {
    if (busy) return;
    setBusy('delete');
    try {
      await removeSavedForLater(item.productId, tab);
      toast.success('Removed from Saved for Later');
      notifySavedChanged();
      onDone?.('deleted', item);
      onClose();
    } catch (err) {
      toast.error(err?.message || 'Could not delete this item');
    } finally {
      setBusy('');
    }
  };

  return (
    <div className="fixed inset-0 z-[1200] bg-black/55 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Move saved item to cart" data-testid="move-saved-modal" onClick={onClose}>
      <div className="bg-white rounded-3xl w-full max-w-[400px] p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between pb-3 border-b border-slate-200">
          <h2 className="text-[19px] font-extrabold text-slate-900">Move Saved Item to Cart</h2>
          <button type="button" aria-label="Close" data-testid="move-saved-close" onClick={onClose} className="w-9 h-9 -mr-1 rounded-full flex items-center justify-center text-slate-500 hover:bg-slate-100"><X size={22} /></button>
        </div>

        <div className="flex gap-3.5 items-center py-4 border-b border-slate-200">
          <div className="relative w-[92px] h-[92px] rounded-2xl border border-slate-200 bg-white p-1.5 flex items-center justify-center flex-shrink-0 overflow-hidden">
            <OfferBadge price={item.price} mrp={item.mrp} className="absolute top-0 left-0 z-10 text-[8.5px] px-1 py-[2px]" />
            <img src={item.image} alt={item.name} className="max-w-full max-h-full object-contain" onError={handleImageError} />
          </div>
          <div className="min-w-0">
            <h3 className="text-[17px] font-extrabold text-slate-900 leading-tight line-clamp-2" data-testid="move-saved-name">{item.name}</h3>
            <p className="text-[13.5px] text-slate-500 mt-0.5">Quantity: {qty}</p>
            <div className="mt-1"><PriceTag price={item.price} mrp={item.mrp} size="lg" /></div>
            <div className="mt-1.5"><StockBadge item={item} big /></div>
          </div>
        </div>

        <div className="py-3 border-b border-slate-200">
          <div className="rounded-xl flex items-center gap-3 px-3.5 py-3" style={{ background: `${accent}14` }} data-testid="move-saved-destination">
            <ShoppingCart size={30} style={{ color: accent }} />
            <div className="min-w-0">
              <p className="text-[12.5px] text-slate-600 leading-tight">Destination cart</p>
              <p className="text-[18px] font-extrabold text-slate-900 leading-tight">{label} Cart</p>
            </div>
          </div>
        </div>

        <div className="flex gap-3 pt-4">
          <button type="button" data-testid="move-saved-delete" onClick={del} disabled={!!busy}
            className="flex-1 h-12 rounded-xl border-2 border-red-600 text-red-600 text-[16px] font-extrabold bg-white active:scale-95 transition-transform disabled:opacity-60">
            {busy === 'delete' ? 'Deleting…' : 'Delete'}
          </button>
          <button type="button" data-testid="move-saved-confirm" onClick={move} disabled={!!busy || blocked}
            className="flex-1 h-12 rounded-xl text-white text-[16px] font-extrabold active:scale-95 transition-transform disabled:opacity-60"
            style={{ background: blocked ? '#94a3b8' : accent }}>
            {busy === 'move' ? 'Moving…' : (blocked ? 'Not available' : 'Move to Cart')}
          </button>
        </div>
      </div>
    </div>
  );
};

/**
 * Saved for Later section of the cart page: only what was saved from THIS cart's tab. "View All" opens the
 * Saved for Later page on that tab. Nothing saved here = no section.
 */
export const SavedForLaterRail = ({ tab, accentHex }) => {
  const navigate = useNavigate();
  const { items } = useSavedForLater();
  const [moving, setMoving] = useState(null);
  const mine = items.filter((i) => i.marketplaceTab === tab);
  const open = useCallback((item) => navigate('/product-detail', { state: { productId: item.productId, listingId: item.listingId, product: item } }), [navigate]);
  if (!mine.length) return null;
  return (
    <section className="rounded-2xl bg-white/80 border border-slate-200/60 p-3" data-rail="saved_later" data-testid="saved-later-rail" data-tab={tab}>
      <div className="flex items-center justify-between mb-2">
        <h2 className="flex items-center gap-2 text-[16px] font-bold text-slate-900">
          <span className="w-7 h-7 rounded-full bg-blue-600 flex items-center justify-center flex-shrink-0"><Clock size={15} className="text-white" strokeWidth={2.5} /></span>
          Saved for Later <span className="text-[13px] font-semibold text-slate-500" data-testid="saved-later-count">({mine.length} {mine.length === 1 ? 'Item' : 'Items'})</span>
        </h2>
        <button type="button" data-testid="saved-later-view-all" onClick={() => navigate('/profile/saved-for-later', { state: { tab } })} className="min-h-[36px] pl-2 text-[13px] font-bold flex items-center" style={{ color: accentHex }}>
          View All <ChevronRight size={15} />
        </button>
      </div>
      <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-0.5">
        {mine.map((item) => (
          <SavedCard key={`${item.productId}:${item.marketplaceTab}`} item={item} onOpen={open} onMove={setMoving} accentHex={accentHex} />
        ))}
      </div>
      <MoveSavedModal item={moving} onClose={() => setMoving(null)} />
    </section>
  );
};
