import React, { useEffect, useMemo } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useNavigate, useParams, Navigate } from 'react-router-dom';
import useVendorStore from '../../../store/useVendorStore';
import { SECTION_PAGES } from '../utils/sectionLinks';
import { getProductImage } from '../../../shared/utils/imageUtils';
import MithilaProductCard from '../components/common/MithilaProductCard';
import HeadingWithMedia from '../../../shared/components/HeadingWithMedia';
import useTabTheme from '../../../shared/hooks/useTabTheme';

// Header bar and page tint follow the tab the shopper is in, so they match that tab's admin theme.
const SECTION_LOOK = {
  mithilakart: { bar: 'bg-[color:var(--mk-dark,#3E5A44)]', page: 'bg-[color:var(--mk-light,#f4faf6)]' },
  mithilak: { bar: 'bg-[color:var(--ml-primary,#207C8A)]', page: 'bg-[color:var(--ml-light,#F5F9FA)]' },
  quickshop: { bar: 'bg-[color:var(--qs-primary,#F26522)]', page: 'bg-[color:var(--qs-light,#FFF5EE)]' },
  freshgrocery: { bar: 'bg-[color:var(--fg-primary,#D9A21B)]', page: 'bg-[color:var(--fg-light,#FFF8EE)]' },
};

// "View All" page for a home section: lists every product the admin put in that section.
const SectionProducts = () => {
  const { slug } = useParams();
  const navigate = useNavigate();
  const page = SECTION_PAGES[slug];
  const look = SECTION_LOOK[useTabTheme().activeFlow] || SECTION_LOOK.mithilakart;
  const homeSections = useVendorStore((s) => s.homeSections);
  const homeLoading = useVendorStore((s) => s.homeLoading);
  const activeFlow = useVendorStore((s) => s.activeFlow);
  const fetchHomeSections = useVendorStore((s) => s.fetchHomeSections);
  const fetchFlowHome = useVendorStore((s) => s.fetchFlowHome);

  const activeKey = useMemo(() => {
    if (!page) return null;
    return page.storeKeys.find((k) => homeSections?.[k]?.length) || page.storeKeys[0] || null;
  }, [page, homeSections]);

  const items = useMemo(() => (activeKey ? homeSections?.[activeKey] || [] : []), [activeKey, homeSections]);
  const sectionMeta = activeKey ? homeSections?.sectionMeta?.[activeKey] : null;
  const headingTitle = sectionMeta?.title || page?.title || '';
  const headingMedia = sectionMeta?.titleMedia ?? null;

  // Opened directly / refreshed: the home store is empty, so load it.
  useEffect(() => {
    if (!page || items.length) return;
    if (activeFlow && activeFlow !== 'mithilakart' && activeFlow !== 'standard') {
      fetchFlowHome(activeFlow);
    } else {
      fetchHomeSections('standard');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  if (!page) return <Navigate to="/all-offers" replace />;

  const openProduct = (item) => {
    const prod = item.product && Object.keys(item.product).length ? item.product : null;
    navigate('/product-detail', {
      state: {
        productId: item.id,
        product: prod || {
          id: item.id,
          name: item.name || item.title,
          brand: item.brand,
          price: item.price,
          oldPrice: item.mrp || item.price,
          image: item.img,
        },
      },
    });
  };

  return (
    <div className={`${look.page} min-h-screen pb-24 font-sans`} data-testid="section-products-page">
      <div className={`sticky top-0 z-50 ${look.bar} text-white px-4 py-3 flex items-center gap-4 shadow-md`} data-testid="section-products-header">
        <button onClick={() => navigate(-1)} aria-label="Back" className="active:scale-95 p-1 hover:bg-white/10 rounded-full">
          <ArrowLeft size={22} />
        </button>
        <h1 className="text-[19px] font-black tracking-tight">
          <HeadingWithMedia media={headingMedia} size="md" iconClassName="text-white">
            {headingTitle}
          </HeadingWithMedia>
        </h1>
      </div>

      <div className="px-5 py-3 bg-white/70 border-b border-slate-100/50">
        <h2 className="text-[15px] font-black text-[#3F2A20] tracking-tight inline-flex items-center gap-1.5 flex-wrap">
          <HeadingWithMedia media={headingMedia} size="sm">
            {headingTitle}
          </HeadingWithMedia>
          <span className="text-[10.5px] font-semibold text-slate-500 ml-1" data-testid="section-products-count">({items.length} products)</span>
        </h2>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 md:gap-4 p-3 md:p-4">
        {!items.length ? (
          <p className="text-sm text-slate-500 col-span-full text-center py-8">
            {homeLoading ? 'Loading…' : 'No products in this section yet.'}
          </p>
        ) : (
          items.map((item, idx) => (
            <MithilaProductCard
              key={item.id || idx}
              testId="section-product-card"
              product={item}
              title={item.name || item.title}
              image={getProductImage(item.img || item.image)}
              brand={item.brand || item.product?.brand}
              price={item.price}
              mrp={item.mrp}
              rating={Number(item.product?.rating || item.rating) || 0}
              ctaDisabled={!(item.price > 0)}
              ctaLabel="Unavailable"
              onOpen={openProduct}
            />
          ))
        )}
      </div>
    </div>
  );
};

export default SectionProducts;
