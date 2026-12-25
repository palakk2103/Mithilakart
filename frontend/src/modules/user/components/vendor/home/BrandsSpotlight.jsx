import React, { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ChevronRight } from 'lucide-react';
import { useSectionViewAll } from '../../../utils/sectionLinks';
import { tName } from '../../../../../shared/utils/translateName';
import SectionProductRow from './SectionProductRow';
import useVendorStore from '../../../../../store/useVendorStore';
import HeadingWithMedia from '../../../../../shared/components/HeadingWithMedia';

const BrandsSpotlight = ({ items = [], horizontal = false }) => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const handleViewAll = useSectionViewAll('brandsSpotlight');
  const sectionMeta = useVendorStore((s) => s.homeSections?.sectionMeta?.brandsSpotlight);
  const headingTitle = sectionMeta?.title || t('home.brandsSpotlight');
  const headingMedia = sectionMeta?.titleMedia ?? null;

  const handleBrandClick = useCallback((card) => {
    const prodId = card.id || card.product?._id || card.product?.id;
    navigate('/product-detail', { 
      state: { 
        productId: prodId,
        listingId: card.product?.listingId,
        product: card.product || { 
          id: prodId,
          name: card.sub || card.title,
          brand: card.brand || 'Featured',
          price: card.price || 999,
          oldPrice: card.mrp || 1499,
          image: card.img,
          label: 'Spotlight'
        } 
      } 
    });
  }, [navigate]);

  if (!Array.isArray(items) || !items.length) return null;

  // One single sliding row of the shared product card (same as Today's Special Deals).
  const slider = (
    <SectionProductRow
      testId="brand-spotlight-card"
      items={items}
      getTitle={(card) => card.sub || tName(card.title)}
      onOpen={handleBrandClick}
    />
  );

  return (
    <>
      {/* Phone (or the full-width Mithilak layout): heading + one sliding row */}
      <div className={horizontal ? 'px-2 mt-2 mb-1' : 'px-2 mt-2 mb-1 md:hidden'} data-testid="brands-spotlight">
        <div className="flex items-center justify-between gap-3 mb-2 px-0.5">
          <h2 className="min-w-0 text-slate-900 text-[15px] font-black uppercase tracking-tight">
            <HeadingWithMedia media={headingMedia} size="sm">
              {headingTitle}
            </HeadingWithMedia>
          </h2>
          <button type="button" onClick={handleViewAll} data-testid="section-view-all-brandsSpotlight" className="min-h-[32px] flex-shrink-0 flex items-center gap-0.5 text-[12px] font-bold hover:underline text-[color:var(--active-primary,#3E5A44)]">
            {t('common.viewAll')} <ChevronRight size={13} strokeWidth={2.5} />
          </button>
        </div>
        {slider}
      </div>

      {/* Desktop: coloured header panel with the same single sliding row inside */}
      {!horizontal && (
        <div className="hidden md:block md:max-w-[1600px] md:mx-auto md:px-2 md:mt-6" data-testid="brands-spotlight-desktop">
          <div className="bg-[color:var(--mk-primary,#6FAE4A)] text-white px-6 py-4 rounded-t-3xl flex items-center justify-between shadow-sm">
            <h2 className="text-[17px] font-black uppercase tracking-wider">
              <HeadingWithMedia media={headingMedia} size="md" iconClassName="text-white">
                {headingTitle}
              </HeadingWithMedia>
            </h2>
            <div className="flex items-center gap-1.5 opacity-80 text-[11px] font-black">
              <span>⭐ {t('common.sponsored').toUpperCase()}</span>
              <button type="button" onClick={handleViewAll} className="ml-3 flex items-center gap-0.5 text-[12px] font-bold hover:underline cursor-pointer">
                {t('common.viewAll')} <ChevronRight size={14} strokeWidth={2.5} />
              </button>
            </div>
          </div>
          <div className="bg-white border-x border-b border-slate-100 rounded-b-3xl p-6 shadow-md">
            {slider}
          </div>
        </div>
      )}
    </>
  );
};

export default React.memo(BrandsSpotlight);
