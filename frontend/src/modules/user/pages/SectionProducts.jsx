import React, { useEffect, useMemo } from 'react';
import { useNavigate, useParams, Navigate } from 'react-router-dom';
import useVendorStore from '../../../store/useVendorStore';
import { SECTION_PAGES } from '../utils/sectionLinks';
import { getProductImage } from '../../../shared/utils/imageUtils';
import MithilaProductCard from '../components/common/MithilaProductCard';
import HeadingWithMedia from '../../../shared/components/HeadingWithMedia';
import useTabTheme from '../../../shared/hooks/useTabTheme';
import useCartCount from '../../../shared/hooks/useCartCount';
import useProductListTools, { SECTION_LOOK } from '../utils/productListSearch';
import { SectionListHeader, ProductListToolbar, NoProductMatch } from '../components/common/ProductListTools';
import PageBanners from '../components/vendor/landing/PageBanners';

// Header bar and page tint follow the tab the shopper is in, so they match that tab's admin theme (SECTION_LOOK).

// "View All" page for a home section: lists every product the admin put in that section.
const SectionProducts = () => {
  const { slug } = useParams();
  const navigate = useNavigate();
  const page = SECTION_PAGES[slug];
  const theme = useTabTheme();
  const look = SECTION_LOOK[theme.activeFlow] || SECTION_LOOK.mithilakart;
  const cartCount = useCartCount();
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
  // Search / sort only ever look at this section's own products.
  const tools = useProductListTools(items);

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
      <SectionListHeader
        title={headingTitle}
        media={headingMedia}
        barClass={look.bar}
        cartCount={cartCount}
        onBack={() => navigate(-1)}
        onCart={() => navigate('/cart')}
      />

      <ProductListToolbar
        query={tools.query}
        onQuery={tools.setQuery}
        sort={tools.sort}
        onSort={tools.setSort}
        accent={theme.primaryHex}
        section={headingTitle}
      />

      <PageBanners page="section" className="px-3 pt-3" />
      <div className="px-5 py-3 bg-white/70 border-b border-slate-100/50">
        <h2 className="text-[15px] font-black text-[#3F2A20] tracking-tight inline-flex items-center gap-1.5 flex-wrap">
          <HeadingWithMedia media={headingMedia} size="sm">
            {headingTitle}
          </HeadingWithMedia>
          <span className="text-[10.5px] font-semibold text-slate-500 ml-1" data-testid="section-products-count">
            ({tools.isSearching ? `${tools.filtered.length} of ${items.length}` : items.length} products)
          </span>
        </h2>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 md:gap-4 p-3 md:p-4">
        {!items.length ? (
          <p className="text-sm text-slate-500 col-span-full text-center py-8">
            {homeLoading ? 'Loading…' : 'No products in this section yet.'}
          </p>
        ) : !tools.filtered.length ? (
          <NoProductMatch query={tools.query} onClear={() => tools.setQuery('')} />
        ) : (
          tools.filtered.map((item, idx) => (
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
