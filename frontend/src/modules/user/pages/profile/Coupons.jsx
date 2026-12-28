import React, { useEffect, useState } from 'react';
import { ArrowLeft, Ticket, Copy, Clock } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { getMyCoupons } from '../../services/userApi';
import { extractList, mapCoupon } from '../../utils/mappers';
import { useTranslation } from 'react-i18next';
import PageBanners from '../../components/vendor/landing/PageBanners';

const Coupons = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [coupons, setCoupons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const data = await getMyCoupons();
        if (!cancelled) {
          setCoupons(extractList(data).map(mapCoupon));
        }
      } catch (err) {
        if (!cancelled) setError(err.message || t('auto.failedToLoadCoupons'));
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const isQuickShopFlow = localStorage.getItem('isQuickShopFlow') === 'true';
  const isMithilakFlow = localStorage.getItem('isMithilakFlow') === 'true';
  const isFreshGroceryFlow = localStorage.getItem('isFreshGroceryFlow') === 'true';

  const pageBg = isMithilakFlow ? 'bg-gradient-to-b from-[color:var(--ml-light,#e0f2f1)]/60 via-[color:var(--ml-light,#f2faf9)] to-[#ffffff]' : isFreshGroceryFlow ? 'bg-gradient-to-b from-[color:var(--fg-light,#FFF0A0)]/25 via-[#FFFDF3] to-[#FFF]' : (isQuickShopFlow ? 'bg-[color:var(--qs-light,#fff5f7)]' : 'bg-bg-cream');
  const headerBg = isMithilakFlow ? 'bg-gradient-to-r from-[color:var(--ml-primary,#207C8A)] to-[color:var(--ml-dark,#144f58)]' : isFreshGroceryFlow ? 'bg-[color:var(--fg-light,#FFF0A0)]' : (isQuickShopFlow ? 'bg-gradient-to-r from-[color:var(--qs-primary,#F26522)] to-[color:var(--qs-accent,#FF8C00)]' : 'bg-[#FCF7EE] border-b border-[#F3E3CD]/60');
  const headerTextColor = (isMithilakFlow || isQuickShopFlow) ? 'text-white' : (isFreshGroceryFlow ? 'text-black' : 'text-[#3C2415]');

  const primaryText = isMithilakFlow ? 'text-[color:var(--ml-primary,#207C8A)]' : isFreshGroceryFlow ? 'text-[color:var(--fg-primary,#D9A21B)]' : (isQuickShopFlow ? 'text-[color:var(--qs-primary,#F26522)]' : 'text-[color:var(--mk-primary,#6FAE4A)]');
  const primaryBg = isMithilakFlow ? 'bg-[color:var(--ml-primary,#207C8A)]' : isFreshGroceryFlow ? 'bg-[color:var(--fg-primary,#D9A21B)]' : (isQuickShopFlow ? 'bg-[color:var(--qs-primary,#F26522)]' : 'bg-[color:var(--mk-primary,#6FAE4A)]');
  const primaryBgHover = isMithilakFlow ? 'hover:bg-[color:var(--ml-dark,#1a6874)]' : isFreshGroceryFlow ? 'hover:bg-[#c08f16]' : (isQuickShopFlow ? 'hover:bg-[#d64f19]' : 'hover:bg-[color:var(--mk-dark,#5b953d)]');
  const primaryLightBgColor = isMithilakFlow ? 'bg-[color:var(--ml-primary,#207C8A)]/10' : isFreshGroceryFlow ? 'bg-[color:var(--fg-primary,#D9A21B)]/10' : (isQuickShopFlow ? 'bg-[color:var(--qs-primary,#F26522)]/10' : 'bg-[#e8fced]');
  const primaryBorderLight = isMithilakFlow ? 'border-[color:var(--ml-primary,#207C8A)]/20 group-hover:border-[color:var(--ml-primary,#207C8A)]/40' : isFreshGroceryFlow ? 'border-[color:var(--fg-primary,#D9A21B)]/20 group-hover:border-[color:var(--fg-primary,#D9A21B)]/40' : (isQuickShopFlow ? 'border-[color:var(--qs-primary,#F26522)]/20 group-hover:border-[color:var(--qs-primary,#F26522)]/40' : 'border-[color:var(--mk-primary,#6FAE4A)]/20 group-hover:border-[color:var(--mk-primary,#6FAE4A)]/40');
  const primaryBorderInput = isMithilakFlow ? 'border-[color:var(--ml-primary,#207C8A)]/10 group-hover:border-[color:var(--ml-primary,#207C8A)]/30' : isFreshGroceryFlow ? 'border-[color:var(--fg-primary,#D9A21B)]/10 group-hover:border-[color:var(--fg-primary,#D9A21B)]/30' : (isQuickShopFlow ? 'border-[color:var(--qs-primary,#F26522)]/10 group-hover:border-[color:var(--qs-primary,#F26522)]/30' : 'border-[color:var(--mk-primary,#6FAE4A)]/10 group-hover:border-[color:var(--mk-primary,#6FAE4A)]/30');
  const gradientOverlay = isMithilakFlow ? 'from-[color:var(--ml-primary,#207C8A)]/5' : isFreshGroceryFlow ? 'from-[color:var(--fg-primary,#D9A21B)]/5' : (isQuickShopFlow ? 'from-[color:var(--qs-primary,#F26522)]/5' : 'from-[color:var(--mk-primary,#6FAE4A)]/5');

  return (
    <motion.div 
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      className={`${pageBg} min-h-screen text-slate-900 relative transition-colors duration-300`}
    >
      {/* Global Repeating Mithila Art Page Background Texture */}
      {!(isMithilakFlow || isQuickShopFlow || isFreshGroceryFlow) && (
        <div 
          className="fixed inset-0 pointer-events-none z-0 bg-repeat opacity-[0.018] select-none"
          style={{
            backgroundImage: "url('/Screenshot 2026-07-17 130906.png')",
            backgroundSize: '360px',
          }}
        />
      )}

      {/* Header (Matching App Theme) */}
      <div className={`sticky top-0 z-50 p-4 flex items-center gap-4 shadow-sm relative z-10 transition-colors duration-300 ${headerBg}`}>
        <button onClick={() => navigate(-1)} className={`hover:opacity-85 transition-opacity ${headerTextColor}`}>
          <ArrowLeft size={24} />
        </button>
        <h1 className={`text-lg font-bold tracking-wider ${headerTextColor}`}>{t('auto.myCoupons')}</h1>
      </div>

      <div className="container mx-auto px-4 py-6 w-full space-y-6 relative z-10">
        <PageBanners page="coupons" className="" />
        {loading && <p className="text-sm text-gray-500">{t('auto.loadingCoupons')}</p>}
        {error && <p className="text-sm text-red-600">{error}</p>}
        {coupons.map((coupon, idx) => (
          <div key={idx} className="relative group overflow-hidden bg-white rounded-2xl shadow-sm border border-gray-100 hover:shadow-md transition-all">
            <div className={`absolute inset-0 bg-gradient-to-r ${gradientOverlay} to-transparent opacity-0 group-hover:opacity-100 transition-opacity`}></div>
            <div className={`border-2 border-dashed ${primaryBorderLight} rounded-2xl p-6 relative z-10 transition-all`}>
              <div className="flex justify-between items-start mb-4">
                <div className={`p-3 ${primaryLightBgColor} rounded-xl ${primaryText}`}>
                   <Ticket size={24} />
                </div>
                <div className="text-right">
                   <h2 className={`text-2xl font-black ${primaryText} italic leading-none mb-1`}>{coupon.discount}</h2>
                   <p className="text-[10px] font-black uppercase tracking-widest text-gray-400">{t('x.minOrder')} {coupon.minOrder}</p>
                </div>
              </div>
              
              <div className="space-y-4">
                <div>
                  <h3 className="text-sm font-extrabold text-slate-800 tracking-tight mb-1">{coupon.desc}</h3>
                  <div className="flex items-center gap-1 text-gray-500">
                    <Clock size={12} />
                    <span className="text-[10px] font-bold uppercase tracking-widest">{coupon.expiry}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <div className={`flex-1 ${primaryLightBgColor} border ${primaryBorderInput} rounded-xl py-3 px-4 flex items-center justify-between transition-all`}>
                    <span className={`text-xs font-black uppercase tracking-[3px] ${primaryText}`}>{coupon.code}</span>
                    <Copy size={16} className={`${primaryText}/70 cursor-pointer hover:${primaryText} transition-colors`} />
                  </div>
                  <button className={`${primaryBg} text-white px-6 py-3 rounded-xl font-black uppercase tracking-widest text-[10px] shadow-sm ${primaryBgHover} active:scale-95 transition-all`}>{t('auto.apply')}</button>
                </div>
              </div>
            </div>
          </div>
        ))}

        {coupons.length === 0 && (
          <div className="flex flex-col items-center justify-center py-20 text-center space-y-4">
             <div className={`w-20 h-20 ${primaryLightBgColor} rounded-full flex items-center justify-center ${primaryText}`}>
                <Ticket size={40} />
             </div>
             <h3 className={`text-lg font-black uppercase tracking-widest ${primaryText}`}>{t('auto.noActiveCoupons')}</h3>
             <p className="text-sm text-gray-500 font-bold max-w-xs">{t('auto.donTWorryKeepShopping')}</p>
          </div>
        )}
      </div>
    </motion.div>
  );
};

export default Coupons;
