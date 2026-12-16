import React, { useCallback } from 'react';
import { ChevronRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import SectionProductRow from './SectionProductRow';
import { useSectionViewAll } from '../../../utils/sectionLinks';
import useVendorStore from '../../../../../store/useVendorStore';
import HeadingWithMedia from '../../../../../shared/components/HeadingWithMedia';

// Custom header flower matching Mithila art
const HeaderFlower = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className="inline-block align-middle mx-1.5">
    {/* Green petals (cross) */}
    <path d="M12 2C13.5 6.5 13.5 6.5 12 11C10.5 6.5 10.5 6.5 12 2Z" fill="#4B6C36" />
    <path d="M12 22C13.5 17.5 13.5 17.5 12 13C10.5 17.5 10.5 17.5 12 22Z" fill="#4B6C36" />
    <path d="M2 12C6.5 13.5 6.5 13.5 11 12C6.5 10.5 6.5 10.5 2 12Z" fill="#4B6C36" />
    <path d="M22 12C17.5 13.5 17.5 13.5 13 12C17.5 10.5 17.5 10.5 22 12Z" fill="#4B6C36" />
    {/* Orange petals (diagonals) */}
    <path d="M5.5 5.5C8.5 7.5 8.5 7.5 10 9C8.5 8.5 8.5 8.5 5.5 5.5Z" fill="#D35400" stroke="#D35400" strokeWidth="1.5" strokeLinecap="round" />
    <path d="M18.5 5.5C15.5 7.5 15.5 7.5 14 9C15.5 8.5 15.5 8.5 18.5 5.5Z" fill="#D35400" stroke="#D35400" strokeWidth="1.5" strokeLinecap="round" />
    <path d="M5.5 18.5C8.5 16.5 8.5 16.5 10 15C8.5 15.5 8.5 15.5 5.5 18.5Z" fill="#D35400" stroke="#D35400" strokeWidth="1.5" strokeLinecap="round" />
    <path d="M18.5 18.5C15.5 16.5 15.5 16.5 14 15C15.5 15.5 15.5 15.5 18.5 18.5Z" fill="#D35400" stroke="#D35400" strokeWidth="1.5" strokeLinecap="round" />
    {/* Center core */}
    <circle cx="12" cy="12" r="3" fill="#E67E22" />
    <circle cx="12" cy="12" r="1.2" fill="#FFF" />
  </svg>
);

const TopSelection = ({ items = [] }) => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const handleViewAll = useSectionViewAll('topSelection');
  const sectionMeta = useVendorStore((s) => s.homeSections?.sectionMeta?.topSelection);
  const headingTitle = sectionMeta?.title || t('home.topSelection');
  const headingMedia = sectionMeta?.titleMedia ?? null;

  const handleProductClick = useCallback((product) => {
    navigate('/product-detail', {
      state: {
        // The real product the admin placed in this section — it used to open
        // a made-up one (random id, Rs 999, 4.8 stars).
        productId: product.id,
        product: product.product && Object.keys(product.product).length ? product.product : {
          id: product.id,
          name: product.name,
          brand: product.brand,
          price: product.price,
          oldPrice: product.mrp,
          image: product.img,
        }
      }
    });
  }, [navigate]);

  return (
    <div className="py-3 px-3 w-full max-w-[1600px] mx-auto select-none bg-transparent">
      {/* Section Header */}
      <div className="flex justify-between items-center mb-4 px-1">
        <div className="flex items-center min-w-0 pr-2">
          <h2 className="text-[13px] sm:text-[16px] md:text-[22px] font-black text-[#4E2812] uppercase tracking-normal sm:tracking-[0.08em] font-serif whitespace-nowrap truncate">
            <HeadingWithMedia
              media={headingMedia}
              size="md"
              fallbackLeft={<HeaderFlower />}
              fallbackRight={<HeaderFlower />}
              className="inline-flex items-center gap-1"
            >
              {headingTitle}
            </HeadingWithMedia>
          </h2>
        </div>
        <button
          onClick={handleViewAll}
          aria-label="View all top selection"
          data-testid="section-view-all-topSelection"
          className="w-8 h-8 rounded-full border border-[#D35400]/40 border-dashed flex items-center justify-center bg-[#FAF6EE]/50 hover:bg-[#F3E3CD]/30 active:scale-90 transition-all duration-200"
        >
          <ChevronRight size={16} className="text-[#4E2812]" strokeWidth={2.5} />
        </button>
      </div>

      {/* One sliding row of the shared product card (same as Today's Special Deals) */}
      <SectionProductRow
        testId="top-selection-card"
        items={(items || []).slice(0, 12)}
        getTitle={(p) => p.name || p.title}
        onOpen={handleProductClick}
      />
    </div>
  );
};

export default React.memo(TopSelection);
