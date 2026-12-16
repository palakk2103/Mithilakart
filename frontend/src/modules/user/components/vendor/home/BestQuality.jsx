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

const BestQuality = ({ items = [] }) => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const handleViewAll = useSectionViewAll('bestQualityGuaranteed');
  const sectionMeta = useVendorStore((s) => s.homeSections?.sectionMeta?.bestQualityGuaranteed);
  const headingTitle = sectionMeta?.title || t('home.bestQuality') || t('auto.bestQualityGuaranteed');
  const headingMedia = sectionMeta?.titleMedia ?? null;

  const products = (Array.isArray(items) && items.length)
    ? items.slice(0, 12).map((item) => {
        const prod = item.product || {};
        return {
          id: item.id || item._id || item.productId || prod._id || prod.id,
          name: item.title || item.name || prod.title || prod.name || 'Product',
          tag: item.tag || item.badge || 'Popular',
          img: item.img || item.image || prod.image || (Array.isArray(prod.images) ? prod.images[0]?.url : null),
          price: item.price ?? prod.price,
          mrp: item.mrp ?? prod.mrp,
          brand: item.brand ?? prod.brand,
          product: prod,
        };
      })
    : [];

  const handleProductClick = useCallback((product) => {
    const prodId = product.id;
    if (!prodId) return;
    navigate('/product-detail', {
      state: {
        productId: prodId,
        product: product.product && Object.keys(product.product).length ? product.product : {
          id: prodId,
          name: product.name,
          brand: product.brand || 'Premium Quality',
          price: product.price || 0,
          oldPrice: product.mrp || product.price,
          image: product.img,
          label: 'Best Quality',
        },
      },
    });
  }, [navigate]);

  if (!products.length) return null;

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
          aria-label="View all best quality products"
          data-testid="section-view-all-bestQualityGuaranteed"
          className="w-8 h-8 rounded-full border border-[#D35400]/40 border-dashed flex items-center justify-center bg-[#FAF6EE]/50 hover:bg-[#F3E3CD]/30 active:scale-90 transition-all duration-200"
        >
          <ChevronRight size={16} className="text-[#4E2812]" strokeWidth={2.5} />
        </button>
      </div>

      {/* One sliding row of the shared product card (same as Today's Special Deals) */}
      <SectionProductRow
        testId="best-quality-card"
        items={products}
        getTitle={(p) => p.name}
        onOpen={handleProductClick}
      />
    </div>
  );
};

export default React.memo(BestQuality);
