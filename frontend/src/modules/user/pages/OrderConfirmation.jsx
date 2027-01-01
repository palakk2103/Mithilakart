import React, { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { CheckCircle, Truck, ArrowLeft } from 'lucide-react';
import { formatPrice } from '../../../shared/utils/priceFormatter';
import ElectronicsImg from '../../../assets/products/product04.jpg';
import { handleImageError } from '../../../shared/utils/imageUtils';
import { useTranslation } from 'react-i18next';
import i18n from '../../../i18n';
import OrderGame from '../components/common/OrderGame';
import PageBanners from '../components/vendor/landing/PageBanners';
import { formatDate } from '../../../features/purohit/booking';
import { PUJA_BOOKINGS_PATH } from '../../../features/purohit/navigation';
const dateLocale = () => ((i18n.language || 'en').split('-')[0] === 'en' ? 'en-GB' : 'hi-IN');

const OrderConfirmation = () => {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();

  const isMithilakFlow = localStorage.getItem('isMithilakFlow') === 'true';
  const isQuickShopFlow = localStorage.getItem('isQuickShopFlow') === 'true';
  const isFreshGroceryFlow = localStorage.getItem('isFreshGroceryFlow') === 'true';

  const primaryBgHover = isMithilakFlow 
    ? 'bg-[color:var(--ml-primary,#207C8A)] hover:bg-[color:var(--ml-dark,#1a6874)]' 
    : isFreshGroceryFlow 
      ? 'bg-[color:var(--fg-primary,#D9A21B)] hover:bg-[color:var(--fg-dark,#c49218)]' 
      : isQuickShopFlow 
        ? 'bg-[color:var(--qs-primary,#F26522)] hover:bg-[color:var(--qs-dark,#d9561b)]' 
        : 'bg-[color:var(--mk-primary,#6FAE4A)] hover:bg-[color:var(--mk-dark,#5b953d)]';

  const primaryText = isMithilakFlow 
    ? 'text-[color:var(--ml-primary,#207C8A)]' 
    : isFreshGroceryFlow 
      ? 'text-[color:var(--fg-primary,#D9A21B)]' 
      : isQuickShopFlow 
        ? 'text-[color:var(--qs-primary,#F26522)]' 
        : 'text-[color:var(--mk-primary,#6FAE4A)]';

  const shopNowLink = isMithilakFlow 
    ? '/mithilak' 
    : isFreshGroceryFlow 
      ? '/fresh-grocery' 
      : isQuickShopFlow 
        ? '/quick-shop' 
        : '/home';

  const { placedOrder, checkoutItems, pujaBookings } = location.state || {};

  const defaultProduct = {
    name: 'EVOFOX Blaze Wired Ambidextrous Gaming Mouse',
    price: 622,
    image: ElectronicsImg,
    qty: 1
  };

  const orderDetails = placedOrder || {
    id: 'OD123456789',
    status: 'Confirmed',
    date: new Date().toLocaleDateString(dateLocale(), { day: 'numeric', month: 'short', year: 'numeric' })
  };

  // The section this order belongs to: the order says so; older states fall back to the tab being shopped.
  const orderTab = orderDetails.marketplaceTab
    || (isMithilakFlow ? 'mithilak' : isFreshGroceryFlow ? 'groceries_fresh' : isQuickShopFlow ? 'quick_shop' : 'mithilakart');

  const items = checkoutItems || [defaultProduct];
  const firstItem = items[0] || defaultProduct;

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const deliveryDate = new Date();
  deliveryDate.setDate(deliveryDate.getDate() + 2);
  const estDeliveryStr = deliveryDate.toLocaleDateString(dateLocale(), {
    weekday: 'short',
    day: 'numeric',
    month: 'short'
  });

  return (
    <div className={`min-h-screen flex flex-col items-center justify-center gap-4 w-full px-4 py-6 overflow-y-auto transition-colors duration-300 ${
      isFreshGroceryFlow ? 'bg-gradient-to-b from-[color:var(--fg-light,#FFF0A0)]/45 via-[#FFFDF3]/95 to-white' : 'bg-[#f0f3f6]'
    }`}>
      {/* Background Texture */}
      {(isFreshGroceryFlow || !(isMithilakFlow || isQuickShopFlow)) && (
        <div 
          className="fixed inset-0 pointer-events-none z-0 bg-repeat opacity-[0.03] select-none"
          style={{
            backgroundImage: "url('/Screenshot 2026-07-17 130906.png')",
            backgroundSize: '360px',
          }}
        />
      )}

      <PageBanners page="order_confirmation" className="max-w-md relative z-10" />
      <div className="bg-white rounded-[32px] p-6 border border-slate-100/50 shadow-xl max-w-md w-full text-center relative z-10 animate-in zoom-in duration-500 space-y-6">
        <div>
          <div className="w-16 h-16 bg-green-500 rounded-full flex items-center justify-center mb-4 shadow-lg shadow-green-100 mx-auto">
            <CheckCircle size={32} className="text-white" strokeWidth={2.5} />
          </div>
          <h2 className="text-2xl font-black text-slate-900 tracking-tight">{t('auto.orderPlacedSuccessfully')}</h2>
          <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest mt-1">
            {t('orders.orderId')}: {orderDetails.id}
          </p>
        </div>

        {/* Product & Order Details Card */}
        <div className="bg-slate-50/80 rounded-2xl p-4 border border-slate-100 text-left space-y-4">
          <div className="flex gap-4 items-center">
            <div className="w-16 h-16 bg-white border border-slate-100 rounded-xl p-1.5 flex-shrink-0 flex items-center justify-center">
              <img src={firstItem.image || firstItem.img} className="w-full h-full object-contain mix-blend-multiply" alt="product" loading="lazy" decoding="async" onError={handleImageError} />
            </div>
            <div className="flex-1 min-w-0">
              <h4 className="text-[13.5px] font-black text-slate-800 line-clamp-2 leading-snug">{firstItem.name}</h4>
              <div className="flex justify-between items-center mt-2">
                <span className="text-[14px] font-black text-slate-900">{formatPrice(firstItem.price)}</span>
                <span className="text-[11px] text-slate-400 font-bold">{t('common.quantity')}: {firstItem.qty || 1}</span>
              </div>
            </div>
          </div>

          <div className="border-t border-dashed border-slate-200 pt-3 flex items-center gap-2">
            <Truck size={16} className={primaryText} />
            <p className="text-[12.5px] text-slate-705 font-medium">
              {t('checkout.estimatedDelivery')}: <span className={`font-black ${primaryText}`}>{estDeliveryStr}</span>
            </p>
          </div>
        </div>

        {/* Puja booked in the same checkout */}
        {pujaBookings?.length > 0 && (
          <div className="bg-slate-50/80 rounded-2xl p-4 border border-slate-100 text-left" data-testid="confirmation-puja">
            <h3 className="text-[13.5px] font-black text-slate-800">Puja booked ({pujaBookings.length})</h3>
            <ul className="mt-2 space-y-2">
              {pujaBookings.map((b) => (
                <li key={b.id} className="text-[12.5px] text-slate-600">
                  <p className="font-black text-slate-800">{b.ritualName} · {b.panditName}</p>
                  <p className="font-semibold">{formatDate(b.date)} · {b.slot} · {b.id}</p>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-[11.5px] font-semibold text-slate-500">Waiting for the purohit to approve. Pay on the puja day.</p>
            <button type="button" onClick={() => navigate(PUJA_BOOKINGS_PATH)} className={`mt-2 text-[12.5px] font-black underline ${primaryText}`}>View My Bookings</button>
          </div>
        )}

        {/* Action Buttons */}
        <div className="space-y-3 pt-2">
          <button 
            onClick={() => navigate(`/profile/orders/${orderDetails.id}`)}
            className={`w-full ${primaryBgHover} text-white py-4 rounded-full font-black uppercase text-[12px] tracking-widest shadow-md active:scale-95 transition-transform`}
          >
            {t('auto.trackOrder')}
          </button>
          <button 
            onClick={() => navigate(shopNowLink)}
            className="w-full bg-white border-2 border-slate-200 text-slate-750 hover:bg-slate-50 py-4 rounded-full font-black uppercase text-[12px] tracking-widest active:scale-95 transition-transform"
          >
            {t('auto.continueShopping')}
          </button>
        </div>
      </div>

      <OrderGame marketplaceTab={orderTab} />
    </div>
  );
};

export default OrderConfirmation;
