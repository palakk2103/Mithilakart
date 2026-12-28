import { Fragment, useEffect, useRef, useState, useCallback, lazy, Suspense } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import CategoryBox from '../components/common/CategoryBox';
import SubcategoryRow from '../components/common/SubcategoryRow';
import { useSubcategoryLayout } from '../hooks/useSubcategoryLayout';
import { getCategoryLanding, getHome, getBanners } from '../services/storefrontApi';
import { getCategories, getCategoryProducts } from '../services/catalogApi';
import { extractList, mapMithilaCategoryCards, mapNavChips, mapProductForCard } from '../utils/mappers';
import { openMithilaCategory, openMithilaListing, openCategoryExplorer, resolveChipCategory } from '../utils/categoryLandingNav';
import { addProductToCart } from '../utils/cartUtils';
import { MithilaDealCard } from './Mithilak';
import { MithilaHeaderChips } from '../components/common/FolderTabChips';
import PeekBannerCarousel from '../components/vendor/landing/PeekBannerCarousel';
import ScrollRow from '../components/vendor/home/ScrollRow';
import LazySection from '../components/vendor/home/LazySection';
import PackagePromo from '../components/vendor/PackagePromo';
import { getImageUrl, handleImageError } from '../../../shared/utils/imageUtils';
import HeadingWithMedia from '../../../shared/components/HeadingWithMedia';
import { categorySectionPath } from '../utils/sectionLinks';

const CategoryProductsSection = lazy(() => import('../components/vendor/CategoryProductsSection'));

// ───────────────────────── Subcategory slider ─────────────────────────
// `wrap` (Mithilak): no side scrolling - as many tiles as fit go in one row, the rest wrap to the next rows.
// Mithilak: sub-categories and packages each sit in their own softly tinted box (same tint, taken from the theme colour).
// Packages under the Mithilak tiles sit in the same kind of box.
const SECTION_BOX = 'rounded-[20px] border border-[color:var(--ml-primary,#207C8A)]/15 bg-[color-mix(in_srgb,var(--ml-primary,#207C8A)_8%,white)] p-3 md:p-4';

const SubcategorySlider = ({ items, onSelect, title, titleMedia = null, section, categoryId }) => {
  const layout = useSubcategoryLayout(section, 'grid', categoryId);
  return (
  <CategoryBox section={section} data-testid="landing-subcategories">
    <h2 className="text-[17px] md:text-[19px] font-bold text-[#3F2A20] mb-2 px-1">
      <HeadingWithMedia media={titleMedia} size="md">{title}</HeadingWithMedia>
    </h2>
    <SubcategoryRow
      testId="landing-subcategory-grid"
      layout={layout}
      scrollClassName="items-start gap-3 md:gap-4 pb-2 pt-1 -mx-1 px-1"
      gridClassName="grid-cols-4 sm:grid-cols-5 md:grid-cols-7 lg:grid-cols-9 xl:grid-cols-11 gap-x-2 gap-y-3 pt-1"
    >
      {items.map((item) => (
        <button
          type="button"
          key={item.id}
          data-testid="landing-subcategory"
          onClick={() => onSelect(item)}
          className={`${layout === 'grid' ? 'min-w-0' : 'flex-shrink-0 w-[72px] md:w-[88px]'} flex flex-col items-center cursor-pointer group active:scale-95 transition-transform outline-none`}
        >
          <div className={`w-full max-w-[88px] aspect-square rounded-[16px] overflow-hidden bg-[#FAF9F5] border border-[#EADCC9]/60 group-hover:border-[color:var(--ml-primary,#207C8A)]/40 group-hover:shadow-[0_6px_15px_rgba(32,124,138,0.08)] transition-all p-0.5`}>
            <img
              src={getImageUrl(item.imageUrl || item.iconUrl)}
              alt={item.name}
              loading="lazy"
              decoding="async"
              onError={handleImageError}
              className="w-full h-full object-cover rounded-[13px] group-hover:scale-[1.04] transition-transform duration-500"
            />
          </div>
          <span className="w-full mt-1.5 text-[11px] md:text-[12px] font-bold text-[#3F2A20] text-center leading-[1.2] line-clamp-2 break-words min-h-[2.4em]">
            {item.name}
          </span>
        </button>
      ))}
    </SubcategoryRow>
  </CategoryBox>
  );
};

// ───────────────────────── Promotional product section ─────────────────────────
const ProductSection = ({ block, onProduct, onAdd, onCta }) => (
  <section data-testid="landing-section" data-section-title={block.title}>
    <div className="flex items-end justify-between mb-3 px-1 gap-3">
      <div className="min-w-0">
        <h2 className="text-[17px] md:text-[19px] font-bold text-[#3F2A20] tracking-tight leading-tight">
          <HeadingWithMedia media={block.titleMedia} size="md">{block.title}</HeadingWithMedia>
        </h2>
        {block.subtitle && (
          <p className="text-[11px] text-[color:var(--ml-primary,#207C8A)] font-extrabold tracking-wide uppercase mt-0.5 line-clamp-1">
            <HeadingWithMedia media={block.subtitleMedia} size="xs">{block.subtitle}</HeadingWithMedia>
          </p>
        )}
      </div>
      <button type="button" data-testid="section-view-all" onClick={() => onCta(block)} className="min-h-[32px] text-[12px] text-[color:var(--ml-primary,#207C8A)] font-bold hover:underline flex items-center gap-0.5 flex-shrink-0">
        {block.ctaText || 'View All'} <ChevronRight size={13} strokeWidth={2.5} />
      </button>
    </div>

    {block.imageUrl && (
      <div
        role={block.ctaLink ? 'link' : undefined}
        onClick={() => block.ctaLink && onCta(block)}
        className={`mb-3 w-full aspect-[16/5] md:aspect-[21/5] rounded-[18px] overflow-hidden border border-[color:var(--ml-primary,#207C8A)]/20 bg-[#E3F3F5] ${block.ctaLink ? 'cursor-pointer' : ''}`}
      >
        <img src={getImageUrl(block.imageUrl)} alt={block.title} loading="lazy" decoding="async" onError={handleImageError} className="w-full h-full object-cover" />
      </div>
    )}

    <ScrollRow className="flex items-stretch gap-3 md:gap-4 snap-x pb-2 pt-1 -mx-1 px-1">
      {block.products.map((prod) => (
        <div key={prod.listingId || prod.id} className="w-[165px] sm:w-[195px] md:w-[220px] flex-shrink-0 snap-start flex flex-col">
          <MithilaDealCard prod={prod} onNavigate={onProduct} onAddToCart={onAdd} />
        </div>
      ))}
    </ScrollRow>
  </section>
);

// ───────────────────────── Skeleton ─────────────────────────
const LandingSkeleton = () => (
  <div className="space-y-5 animate-pulse" data-testid="landing-skeleton">
    <div className="w-full aspect-[16/7] md:aspect-[21/6] rounded-[18px] bg-slate-200" />
    <div className="flex gap-3 overflow-hidden">
      {Array.from({ length: 6 }).map((_, i) => <div key={i} className="w-[96px] md:w-[130px] flex-shrink-0"><div className="aspect-square rounded-[18px] bg-slate-200" /><div className="h-3 mt-2 rounded bg-slate-200" /></div>)}
    </div>
    <div className="flex gap-3 overflow-hidden">
      {Array.from({ length: 4 }).map((_, i) => <div key={i} className="w-[165px] md:w-[220px] h-[250px] flex-shrink-0 rounded-[18px] bg-slate-200" />)}
    </div>
  </div>
);

// ───────────────────────── Page ─────────────────────────
const CategoryLanding = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const { categoryId } = useParams();
  const isMithilakRoute = location.pathname.startsWith('/mithilak');
  const activeTabKey = isMithilakRoute ? 'mithilak' : 'mithilakart';
  const activeFlowKey = isMithilakRoute ? 'mithilak' : 'standard';
  const homeRoute = isMithilakRoute ? '/mithilak' : '/home';

  const [landing, setLanding] = useState(null);
  const [fallbackCategoryName, setFallbackCategoryName] = useState('');
  const [status, setStatus] = useState('loading'); // loading | ready | fallback | error
  const [headerChips, setHeaderChips] = useState([]);
  const [categoryCards, setCategoryCards] = useState([]);
  const [toast, setToast] = useState('');
  const toastTimer = useRef(null);
  const [reloadKey, setReloadKey] = useState(0);

  const fallbackToListing = useCallback((name) => {
    const catName = name || location.state?.category;
    // Mithilakart has its own listing (the categories explorer); sending it to the Mithilak listing switched the
    // customer into the Mithilak tab.
    if (!isMithilakRoute) {
      openCategoryExplorer(navigate, { flow: 'mithilakart', id: categoryId, name: catName }, { replace: true });
      return;
    }
    // No landing configured: the listing stands in for it, so it carries the packages (P36).
    openMithilaListing(navigate, { id: categoryId, name: catName }, { replace: true, state: { showPackages: true } });
  }, [navigate, categoryId, location.state, isMithilakRoute]);

  // Flow flags: keep tab theme synced with MithilaKart or Mithilak.
  useEffect(() => {
    try {
      localStorage.setItem('isMithilakFlow', isMithilakRoute ? 'true' : 'false');
      localStorage.setItem('isQuickShopFlow', 'false');
      localStorage.setItem('isFreshGroceryFlow', 'false');
    } catch { /* ignore */ }
    window.dispatchEvent(new Event('storage'));
  }, [isMithilakRoute]);

  // Existing header category navigation (same data the active tab uses).
  useEffect(() => {
    let cancelled = false;
    getHome(activeFlowKey).then((data) => { if (!cancelled) setHeaderChips(mapNavChips(data?.chips || [])); }).catch(() => { });
    getCategories({ commerceFlow: activeFlowKey })
      .then((data) => { if (!cancelled) setCategoryCards(mapMithilaCategoryCards(data)); })
      .catch(() => { });
    return () => { cancelled = true; };
  }, [activeFlowKey]);

  useEffect(() => {
    let cancelled = false;
    setStatus('loading');
    getCategoryLanding(categoryId, activeTabKey)
      .then(async (data) => {
        if (cancelled) return;
        // Landing disabled or nothing configured: build the 5-step Amazon-style category flow automatically
        if (!data || data.enabled === false || !data.blocks?.length) {
          try {
            const [catRes, prodRes, bannerRes] = await Promise.all([
              getCategories({ commerceFlow: activeFlowKey }).catch(() => []),
              getCategoryProducts(categoryId, { marketplaceTab: activeTabKey, limit: 24 }).catch(() => []),
              getBanners(activeFlowKey).catch(() => []),
            ]);
            if (cancelled) return;
            const tree = Array.isArray(catRes) ? catRes : catRes?.items || catRes?.data || [];
            const findNode = (nodes) => {
              for (const n of nodes || []) {
                if (String(n.id || n._id) === String(categoryId)) return n;
                const f = findNode(n.children);
                if (f) return f;
              }
              return null;
            };
            const catNode = findNode(tree);
            const matchedCard = categoryCards.find((c) => String(c.id) === String(categoryId));
            const catName = data?.category?.name || catNode?.name || location.state?.category || matchedCard?.name || 'Category';
            const subItems = (catNode?.children || []).map((c) => ({
              id: String(c.id || c._id),
              name: c.name,
              originalName: c.name,
              imageUrl: c.imageUrl || c.iconUrl,
              iconUrl: c.iconUrl || c.imageUrl,
            }));
            const rawProds = extractList(prodRes).map((p) => {
              const card = mapProductForCard(p);
              return { ...card, img: card.image, title: card.name, product: p };
            });
            const bannerList = extractList(bannerRes).slice(0, 4).map((b) => ({
              id: b._id || b.id,
              imageUrl: b.imageUrl || b.image,
              title: b.title || catName,
              ctaLink: b.ctaLink || b.link,
            }));
            const blocks = [];
            if (bannerList.length > 0) {
              blocks.push({ type: 'banner', banners: bannerList });
            } else if (catNode?.imageUrl || matchedCard?.img) {
              blocks.push({ type: 'banner', banners: [{ id: 'cat-hero', imageUrl: catNode?.imageUrl || matchedCard?.img, title: catName }] });
            }
            if (subItems.length > 0) {
              blocks.push({ type: 'subcategories', items: subItems });
            }
            const sectionDefs = [
              { id: 'top-deals', title: `Top Deals in ${catName}`, subtitle: 'Handpicked offers for you', slice: [0, 8] },
              { id: 'best-sellers', title: `Best Sellers in ${catName}`, subtitle: 'Most loved by customers', slice: [6, 14] },
              { id: 'trending-now', title: `Trending in ${catName}`, subtitle: 'Popular picks this week', slice: [12, 20] },
              { id: 'new-arrivals', title: `More to Explore in ${catName}`, subtitle: 'Freshly added styles & essentials', slice: [16, 24] },
            ];
            sectionDefs.forEach((sec) => {
              const items = rawProds.slice(sec.slice[0], sec.slice[1]);
              if (items.length > 0) {
                blocks.push({ id: sec.id, type: 'products', title: sec.title, subtitle: sec.subtitle, ctaText: 'View All', products: items });
              }
            });
            if (blocks.length > 0) {
              setLanding({ category: { id: categoryId, name: catName }, blocks });
              setStatus('ready');
              return;
            }
            setFallbackCategoryName(catName);
            setStatus('fallback');
          } catch {
            if (!cancelled) fallbackToListing(data?.category?.name);
          }
          return;
        }
        setLanding(data);
        setStatus('ready');
      })
      .catch((err) => {
        if (cancelled) return;
        // 404 = not a main category (a sub/child category has no landing): open its listing.
        if (err?.status === 404) fallbackToListing();
        else setStatus('error');
      });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [categoryId, reloadKey]);

  useEffect(() => () => clearTimeout(toastTimer.current), []);

  const showToast = (msg) => {
    setToast(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(''), 2000);
  };

  const go = (link) => {
    if (!link) return;
    if (/^https?:\/\//i.test(link)) window.location.assign(link);
    else navigate(link);
  };

  const isChipActive = (chip) => {
    const target = resolveChipCategory(chip, categoryCards);
    return Boolean(target && String(target.id) === String(categoryId));
  };

  const handleProduct = (p) => {
    navigate('/vendor/product-detail', { state: { productId: p.productId || p.id, product: p.product || p } });
  };

  const handleAdd = async (p, e) => {
    e.stopPropagation();
    e.preventDefault();
    const name = p.title || p.name || 'Product';
    try {
      await addProductToCart({
        id: p.productId || p.product?._id || p.product?.id || p.id,
        listingId: p.listingId,
        marketplaceTab: activeTabKey,
        name,
        price: p.product?.price ?? p.price ?? 0,
        image: p.img || p.image,
      });
      showToast(`${name} added to cart!`);
    } catch (err) {
      if (err?.code !== 'LOGIN_REQUIRED') showToast(err?.message || t('auto.couldNotAddToCart'));
    }
  };

  const handleSectionCta = (block) => {
    if (block.ctaLink) return go(block.ctaLink);
    // Admin sections have their own products page. The stand-in rows built here when the admin
    // configured nothing (type "products") have none, so they open the whole category.
    if (block.type === 'section') return navigate(categorySectionPath(activeTabKey, categoryId, block.id));
    if (!isMithilakRoute) {
      openCategoryExplorer(navigate, { flow: 'mithilakart', id: categoryId, name: landing?.category?.name });
      return;
    }
    openMithilaListing(navigate, { id: categoryId, name: landing?.category?.name });
  };

  // Packages sit right under the category's subcategories (never above them), as one swipeable row.
  const packagesRow = (
    <PackagePromo marketplaceTab={activeTabKey} categoryId={categoryId} categoryName={landing?.category?.originalName || landing?.category?.name || fallbackCategoryName || location.state?.category || ''} className={isMithilakRoute ? SECTION_BOX : ''} />
  );
  const pageHeading = landing?.category?.name || fallbackCategoryName || location.state?.category || '';
  const hasSubcategoriesBlock = Boolean(landing?.blocks?.some((b) => b.type === 'subcategories'));

  const accentVar = isMithilakRoute ? 'var(--ml-primary,#207C8A)' : 'var(--mk-dark,#3E5A44)';
  const mithilakartTabPalette = isMithilakRoute
    ? null
    : { bg: '#EEF6E8', line: '#8DB27A', idleFill: '#E0EED4', idleLine: '#C6DDB3' };

  return (
    <div
      className={`${isMithilakRoute ? 'bg-[#F5F9FA]' : 'bg-[#F6F8F3]'} min-h-screen select-none pb-24`}
      style={isMithilakRoute ? undefined : { '--ml-primary': 'var(--mk-dark,#3E5A44)' }}
      data-testid="category-landing"
    >
      <MithilaHeaderChips
        chips={headerChips}
        isChipActive={isChipActive}
        themeVar={accentVar}
        paletteOverride={mithilakartTabPalette}
        onSelect={(chip) => {
          const id = String(chip?.id || '').toLowerCase();
          const key = String(chip?.rawLabel || chip?.label || '').trim().toLowerCase();
          if (id === 'for-you' || key === 'you buy' || key === 'home') {
            navigate(homeRoute);
            return;
          }
          if (/deal/.test(key) || /deal/.test(id)) {
            navigate(`${homeRoute}?category=Today%27s+Deals`);
            return;
          }
          const target = resolveChipCategory(chip, categoryCards);
          if (target && String(target.id) !== String(categoryId)) {
            if (isMithilakRoute) openMithilaCategory(navigate, target);
            else navigate(`/c/${target.id}`, { state: { category: target.name, categoryId: target.id } });
          }
        }}
      />

      <div className="px-4 pt-3 max-w-[1400px] mx-auto flex flex-col items-start gap-2">
        {/* Mithilak: the category name comes first, then the back button, then banner, then sub-categories */}
        {isMithilakRoute && pageHeading && (
          <h2 data-testid="landing-heading" className="text-[17px] md:text-[19px] font-bold text-[#3F2A20] px-1 leading-snug">{pageHeading}</h2>
        )}
        <button
          type="button"
          onClick={() => navigate(homeRoute)}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white border border-[color:var(--ml-primary,#207C8A)]/35 text-[12.5px] font-bold text-[color:var(--ml-primary,#207C8A)] shadow-xs hover:bg-[color:var(--ml-primary,#207C8A)]/5 active:scale-95 transition-all cursor-pointer"
        >
          ← {isMithilakRoute ? t('common.backToMithilak', 'Back to Mithilak') : t('common.backToMithilakart', 'Back to Mithilakart')}
        </button>
      </div>

      <div className="px-4 py-5 space-y-6 max-w-[1400px] mx-auto">
        {status === 'loading' && <LandingSkeleton />}

        {status === 'fallback' && (() => {
          const liveCatName = fallbackCategoryName || categoryCards.find((c) => String(c.id) === String(categoryId))?.name || location.state?.category || '';
          return liveCatName ? (
            <>
            {packagesRow}
            <Suspense fallback={<LandingSkeleton />}>
              <CategoryProductsSection selectedCategory={liveCatName} onResetToAll={() => navigate('/mithilak')} />
            </Suspense>
            </>
          ) : null;
        })()}

        {status === 'error' && (
          <div className="py-16 text-center space-y-3" data-testid="landing-error">
            <p className="text-[#3F2A20] font-bold">We couldn&apos;t load this page.</p>
            <div className="flex justify-center gap-2">
              <button type="button" onClick={() => setReloadKey((k) => k + 1)} className="px-4 py-2 rounded-full bg-[color:var(--ml-primary,#207C8A)] text-white text-[12px] font-black">
                Try again
              </button>
              <button type="button" onClick={() => fallbackToListing()} className="px-4 py-2 rounded-full border border-[color:var(--ml-primary,#207C8A)] text-[color:var(--ml-primary,#207C8A)] text-[12px] font-black">
                Browse products
              </button>
            </div>
          </div>
        )}

        {status === 'ready' && landing && (
          <>
            <h1 className="sr-only">{landing.category.name}</h1>
            {landing.blocks.map((block, i) => {
              if (block.type === 'banner') {
                return (
                  <Fragment key="banner">
                    <PeekBannerCarousel banners={block.banners} onOpen={go} accent="var(--ml-primary,#207C8A)" />
                    {!hasSubcategoriesBlock && packagesRow}
                  </Fragment>
                );
              }
              if (block.type === 'subcategories') {
                return (
                  <Fragment key="subcategories">
                  <SubcategorySlider
                    title={block.title || t('sidebar.shopByCategory')}
                    titleMedia={block.titleMedia || null}
                    section={isMithilakRoute ? 'mithilak' : 'mithilakart'}
                    categoryId={categoryId}
                    items={block.items}
                    onSelect={(sub) => {
                      if (isMithilakRoute) {
                        openMithilaListing(navigate, { id: sub.id, name: sub.originalName || sub.name });
                      } else {
                        navigate(`/categories?flow=mithilakart`, {
                          state: { flow: 'mithilakart', categoryId: String(sub.id), category: sub.originalName || sub.name },
                        });
                      }
                    }}
                  />
                  {packagesRow}
                  </Fragment>
                );
              }
              const section = (
                <ProductSection key={block.id} block={block} onProduct={handleProduct} onAdd={handleAdd} onCta={handleSectionCta} />
              );
              // Below-the-fold sections render lazily; the first stays eager.
              return i < 3 ? section : <LazySection key={block.id} height="380px">{section}</LazySection>;
            })}
          </>
        )}
      </div>

      {toast && (
        <div className="fixed bottom-[calc(96px+var(--safe-bottom))] left-1/2 -translate-x-1/2 z-[2000] bg-slate-900 text-white px-6 py-3 rounded-full text-[13px] font-bold shadow-2xl">
          {toast}
        </div>
      )}
    </div>
  );
};

export default CategoryLanding;
