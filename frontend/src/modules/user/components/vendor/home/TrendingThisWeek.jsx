import React, { useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import useVendorStore from '../../../../../store/useVendorStore';
import { getProductImage } from '../../../../../shared/utils/imageUtils';
import { useTranslation } from 'react-i18next';
import { useLanguage } from '../../../../../shared/context/LanguageContext';
import SectionProductRow from './SectionProductRow';
import { useSectionViewAll } from '../../../utils/sectionLinks';
import HeadingWithMedia from '../../../../../shared/components/HeadingWithMedia';

const HeaderFlower = ({ isMithilak }) => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className="inline-block align-middle mx-1">
    <path d="M12 2C13.5 6.5 13.5 6.5 12 11C10.5 6.5 10.5 6.5 12 2Z" fill={isMithilak ? "#207C8A" : "#4B6C36"} />
    <path d="M12 22C13.5 17.5 13.5 17.5 12 13C10.5 17.5 10.5 17.5 12 22Z" fill={isMithilak ? "#207C8A" : "#4B6C36"} />
    <path d="M2 12C6.5 13.5 6.5 13.5 11 12C6.5 10.5 6.5 10.5 2 12Z" fill={isMithilak ? "#207C8A" : "#4B6C36"} />
    <path d="M22 12C17.5 13.5 17.5 13.5 13 12C17.5 10.5 17.5 10.5 22 12Z" fill={isMithilak ? "#207C8A" : "#4B6C36"} />
    <path d="M5.5 5.5C8.5 7.5 8.5 7.5 10 9C8.5 8.5 8.5 8.5 5.5 5.5Z" fill={isMithilak ? "#5DB6C3" : "#D35400"} stroke={isMithilak ? "#5DB6C3" : "#D35400"} strokeWidth="1.5" strokeLinecap="round" />
    <path d="M18.5 5.5C15.5 7.5 15.5 7.5 14 9C15.5 8.5 15.5 8.5 18.5 5.5Z" fill={isMithilak ? "#5DB6C3" : "#D35400"} stroke={isMithilak ? "#5DB6C3" : "#D35400"} strokeWidth="1.5" strokeLinecap="round" />
    <path d="M5.5 18.5C8.5 16.5 8.5 16.5 10 15C8.5 15.5 8.5 15.5 5.5 18.5Z" fill={isMithilak ? "#5DB6C3" : "#D35400"} stroke={isMithilak ? "#5DB6C3" : "#D35400"} strokeWidth="1.5" strokeLinecap="round" />
    <path d="M18.5 18.5C15.5 16.5 15.5 16.5 14 15C15.5 15.5 15.5 15.5 18.5 18.5Z" fill={isMithilak ? "#5DB6C3" : "#D35400"} stroke={isMithilak ? "#5DB6C3" : "#D35400"} strokeWidth="1.5" strokeLinecap="round" />
    <circle cx="12" cy="12" r="3" fill={isMithilak ? "#207C8A" : "#E67E22"} />
    <circle cx="12" cy="12" r="1.2" fill="#FFF" />
  </svg>
);

const ViewAllIcon = ({ isMithilak }) => (
  <svg width="9" height="9" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className="inline-block ml-0.5 align-middle">
    <path d="M6 4L14 12L6 20" stroke={isMithilak ? "#207C8A" : "#4B6C36"} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M13 4L21 12L13 20" stroke={isMithilak ? "#207C8A" : "#4B6C36"} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" opacity="0.6" />
  </svg>
);

const TrendingThisWeek = ({ theme, maxItems }) => {
  const { t } = useTranslation();
  const { currentLanguage } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();
  const { homeSections } = useVendorStore();
  const handleViewAll = useSectionViewAll('trendingThisWeek');

  const isMithilak = theme
    ? theme === 'mithilak'
    : location.pathname.includes('/mithilak') || localStorage.getItem('isMithilakFlow') === 'true';

  const metaKey = homeSections.trendingThisWeek?.length
    ? 'trendingThisWeek'
    : homeSections.stillLooking?.length
    ? 'stillLooking'
    : 'trendingThisWeek';
  const sectionMeta = homeSections.sectionMeta?.[metaKey] || homeSections.sectionMeta?.trendingThisWeek;
  const headingTitle = sectionMeta?.title || t('home.trendingThisWeek', { defaultValue: t('auto.trendingThisWeek') });
  const headingMedia = sectionMeta?.titleMedia ?? null;

  const rawList = homeSections.trendingThisWeek?.length
    ? homeSections.trendingThisWeek
    : homeSections.stillLooking?.length
    ? homeSections.stillLooking
    : homeSections.topSelection || [];

  const trendingItems = (maxItems ? rawList.slice(0, maxItems) : rawList).map((item, index) => {
    const prod = item.product || {};
    const name = (currentLanguage !== 'en' && (prod.translations?.[currentLanguage]?.title || item.translations?.[currentLanguage]?.title)) 
      || item.title 
      || item.name 
      || item.label 
      || prod.title 
      || prod.name 
      || t('auto.trendingProduct');
    const image = getProductImage(item.img || item.image || prod.image || (Array.isArray(prod.images) ? prod.images[0]?.url : null));
    const price = item.price ?? prod.price;

    return {
      id: item.id || prod._id || prod.id || index,
      name,
      img: image,
      price,
      product: prod,
    };
  });

  const handleProductClick = useCallback((item) => {
    const prod = item.product || {};
    navigate('/product-detail', {
      state: {
        product: {
          id: item.id || prod._id || prod.id,
          name: item.name,
          brand: prod.brand || 'Trending Product',
          price: item.price || prod.price || 0,
          oldPrice: prod.mrp || item.mrp || item.price || 0,
          image: item.img,
          label: 'Trending This Week',
        },
      },
    });
  }, [navigate]);

  if (!trendingItems.length) return null;

  return (
    <div className={`w-full select-none ${isMithilak ? 'py-1 px-0' : 'py-1 px-2.5 max-w-[1600px] mx-auto'}`}>
      <div className={`transition-all duration-300 font-raleway ${
        isMithilak
          ? 'bg-gradient-to-r from-[#EBF7F9] to-[#F5FAFA] rounded-[18px] md:rounded-[22px] p-3 md:p-4 text-slate-800 shadow-[0_2px_12px_rgba(32,124,138,0.06)] border border-[#BCE3E8]'
          : 'bg-[#FCF7EE] rounded-[18px] md:rounded-[22px] p-3 md:p-4 text-slate-800 shadow-[inset_0_1px_2px_rgba(0,0,0,0.02)] border border-[#F3E3CD]/60'
      }`}>
        <div className="flex justify-between items-center gap-2 mb-2 px-1 flex-nowrap">
          <div className="flex items-center min-w-0 whitespace-nowrap">
            <h3 className={`font-black uppercase font-montserrat ${
              isMithilak ? 'text-[12.5px] md:text-lg tracking-normal text-[#0F3D45]' : 'text-[12.5px] md:text-lg tracking-normal text-[#3C2415]'
            }`}>
              <HeadingWithMedia
                media={headingMedia}
                size="md"
                fallbackLeft={<HeaderFlower isMithilak={isMithilak} />}
                fallbackRight={<HeaderFlower isMithilak={isMithilak} />}
                className="inline-flex items-center gap-1"
              >
                {headingTitle}
              </HeadingWithMedia>
            </h3>
          </div>
          <button
            onClick={handleViewAll}
            data-testid="section-view-all-trendingThisWeek"
            className={`font-bold flex items-center flex-shrink-0 whitespace-nowrap transition-colors duration-200 ${
              isMithilak
                ? 'text-[11px] md:text-sm px-2 py-0.5 rounded-full bg-white border border-[color:var(--ml-primary,#207C8A)]/40 text-[color:var(--ml-primary,#207C8A)] hover:bg-[color:var(--ml-primary,#207C8A)] hover:text-white'
                : 'text-[11px] md:text-sm px-2 py-0.5 rounded-full bg-white border border-[#4B6C36]/40 text-[#4B6C36] hover:bg-[#4B6C36] hover:text-white'
            }`}
          >
            {t('common.viewAll', { defaultValue: t('auto.viewAll') })}
            <ViewAllIcon isMithilak={isMithilak} />
          </button>
        </div>

        <SectionProductRow
          testId="trending-card"
          items={trendingItems}
          getTitle={(i) => i.name}
          variant={isMithilak ? 'mithilak' : 'default'}
          onOpen={handleProductClick}
        />
      </div>
    </div>
  );
};

export default React.memo(TrendingThisWeek);
