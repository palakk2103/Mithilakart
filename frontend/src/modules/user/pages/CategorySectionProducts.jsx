import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import useTabTheme from '../../../shared/hooks/useTabTheme';
import useCartCount from '../../../shared/hooks/useCartCount';
import useIncremental from '../../../shared/hooks/useIncremental';
import InfiniteScrollSentinel from '../../../shared/components/InfiniteScrollSentinel';
import HeadingWithMedia from '../../../shared/components/HeadingWithMedia';
import RailCard from '../components/checkout/RailCard';
import { SectionListHeader, ProductListToolbar, NoProductMatch } from '../components/common/ProductListTools';
import useProductListTools, { SECTION_LOOK } from '../utils/productListSearch';
import { getCategorySectionProducts } from '../services/storefrontApi';
import { mapProductForCard } from '../utils/mappers';
import PageBanners from '../components/vendor/landing/PageBanners';

// The route the shopper came in on decides the tab (and with it the theme and cart).
const tabForPath = (path) => {
  if (path.startsWith('/quick-shop')) return 'quick_shop';
  if (path.startsWith('/fresh-grocery')) return 'groceries_fresh';
  if (path.startsWith('/mithilak')) return 'mithilak';
  return 'mithilakart';
};

/** "View All" page of one category landing section: every product of that section. */
const CategorySectionProducts = () => {
  const { categoryId, sectionId } = useParams();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const tab = tabForPath(pathname);
  const theme = useTabTheme();
  const look = SECTION_LOOK[theme.activeFlow] || SECTION_LOOK.mithilakart;
  const cartCount = useCartCount(tab);

  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState({ key: null, data: null, status: 'loading' });
  const key = `${tab}:${categoryId}:${sectionId}:${attempt}`;
  // An answer for another section (or an earlier try) counts as still loading.
  const current = result.key === key;
  const data = current ? result.data : null;
  const status = current ? result.status : 'loading'; // loading | ready | missing | error

  useEffect(() => {
    let cancelled = false;
    getCategorySectionProducts(categoryId, sectionId, tab)
      .then((res) => { if (!cancelled) setResult({ key, data: res, status: 'ready' }); })
      .catch((err) => { if (!cancelled) setResult({ key, data: null, status: err?.status === 404 ? 'missing' : 'error' }); });
    return () => { cancelled = true; };
  }, [key, categoryId, sectionId, tab]);

  const items = useMemo(
    () => (data?.products || []).map((p) => {
      const card = mapProductForCard(p);
      return { ...card, price: p.price ?? card.price, mrp: p.mrp ?? card.mrp, marketplaceTab: tab };
    }),
    [data, tab]
  );
  // Search / sort only ever look at this section's own products.
  const tools = useProductListTools(items);
  const { visible, hasMore, more } = useIncremental(tools.filtered, 20, `${sectionId}|${tools.query}|${tools.sort}`);

  const section = data?.section;
  const title = section?.title || 'Products';
  const open = (item) => navigate('/product-detail', { state: { productId: item.productId, listingId: item.listingId, product: item } });

  return (
    <div className={`${look.page} min-h-screen pb-24 font-sans`} data-testid="section-products-page">
      <SectionListHeader
        title={title}
        media={section?.titleMedia ?? null}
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
        section={title}
      />

      <PageBanners page="section" className="px-3 pt-3" />
      {status === 'ready' && (
        <div className="px-5 py-3 bg-white/70 border-b border-slate-100/50">
          <h2 className="text-[15px] font-black text-[#3F2A20] tracking-tight inline-flex items-center gap-1.5 flex-wrap">
            <HeadingWithMedia media={section?.titleMedia ?? null} size="sm">{title}</HeadingWithMedia>
            <span className="text-[10.5px] font-semibold text-slate-500 ml-1" data-testid="section-products-count">
              ({tools.isSearching ? `${tools.filtered.length} of ${items.length}` : items.length} {items.length === 1 ? 'product' : 'products'})
            </span>
          </h2>
          {data?.category?.name && <p className="text-[11px] font-semibold text-slate-500 mt-0.5">{data.category.name}</p>}
        </div>
      )}

      <main className="max-w-6xl mx-auto p-3 md:p-4">
        {status === 'loading' && (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3 animate-pulse" aria-busy>
            {Array.from({ length: 8 }).map((_, i) => <div key={i} className="h-60 rounded-xl bg-white" />)}
          </div>
        )}

        {status === 'error' && (
          <div className="text-center py-20">
            <p className="text-[15px] font-bold text-slate-800">We could not load these products.</p>
            <button type="button" onClick={() => setAttempt((n) => n + 1)} className="mt-4 h-11 px-7 rounded-full text-white text-[14px] font-bold" style={{ background: theme.primaryHex }}>Try again</button>
          </div>
        )}

        {status === 'missing' && (
          <div className="text-center py-20">
            <p className="text-[15px] font-bold text-slate-800">This section is no longer available.</p>
            <button type="button" onClick={() => navigate(-1)} className="mt-4 h-11 px-7 rounded-full text-white text-[14px] font-bold" style={{ background: theme.primaryHex }}>Go back</button>
          </div>
        )}

        {status === 'ready' && (tools.filtered.length ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
            {visible.map((item) => <RailCard key={item.listingId || item.id} item={item} onOpen={open} className="w-full" />)}
            {hasMore && <div className="col-span-full"><InfiniteScrollSentinel onVisible={more} watch={visible.length} /></div>}
          </div>
        ) : (
          <div className="grid">
            <NoProductMatch query={tools.query} onClear={() => tools.setQuery('')} empty="No products in this section yet." />
          </div>
        ))}
      </main>
    </div>
  );
};

export default CategorySectionProducts;
