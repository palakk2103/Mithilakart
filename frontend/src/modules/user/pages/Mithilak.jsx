import MithilaProductCard from '../components/common/MithilaProductCard';
import SeasonalHero from '../../../shared/components/SeasonalHero';
import React, { useState, useEffect, useMemo, useCallback, Suspense } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import useVendorStore from '../../../store/useVendorStore';
import { addProductToCart } from '../utils/cartUtils';
import { getCategories } from '../services/catalogApi';
import { mapMithilaCategoryCards, mapNavChips } from '../utils/mappers';
import { openMithilaCategory, resolveChipCategory } from '../utils/categoryLandingNav';
import lazyWithRetry from '../../../shared/utils/lazyWithRetry';
import { MithilaHeaderChips } from '../components/common/FolderTabChips';

// Shared Home Components for Merchandising Pattern Alignment
import LazySection from '../components/vendor/home/LazySection';
import TrendingThisWeek from '../components/vendor/home/TrendingThisWeek';
import AlreadyBoughtSection from '../components/vendor/home/AlreadyBoughtSection';

const TopSelection = lazyWithRetry(() => import('../components/vendor/home/TopSelection'));
const BrandsSpotlight = lazyWithRetry(() => import('../components/vendor/home/BrandsSpotlight'));
const BestQuality = lazyWithRetry(() => import('../components/vendor/home/BestQuality'));
const CategoryProductsSection = lazyWithRetry(() => import('../components/vendor/CategoryProductsSection'));
const PurohitSection = lazyWithRetry(() => import('../components/purohit/PurohitSection'));
const PackageIntroSlider = lazyWithRetry(() => import('../components/vendor/PackageIntroSlider'));

import bannerIllustration from '../../../assets/banner_illustration.png';
import { handleImageError } from '../../../shared/utils/imageUtils';
import HeadingWithMedia from '../../../shared/components/HeadingWithMedia';
import ScrollRow from '../components/vendor/home/ScrollRow';
import PeekBannerCarousel from '../components/vendor/landing/PeekBannerCarousel';
import { useTranslation } from 'react-i18next';
import useOpenBannerLink from '../hooks/useOpenBannerLink';

const getDisplayName = (name) => {
  if (name === 'Mithila Festival & Cultural') return 'Festival & Cultural';
  if (name === 'Mithila Special Cuisines') return 'Special Cuisines';
  if (name === 'Mithila Lac Bangles') return 'Lac Bangles';
  if (name === 'Mithila Handcrafted Items') return 'Handcrafted Decor';
  if (name === 'Mithila Pooja Needs') return 'Pooja Needs';
  if (name === 'Mithila Books & Panchang') return 'Books & Panchang';
  if (name === 'Mithila Achaar') return 'Mithila Achaar';
  return name;
};

// Mithilak deal tile = the shared product card (teal colours, same size/spacing as every page).
export const MithilaDealCard = React.memo(({ prod, onNavigate, onAddToCart, ctaLabel, ctaDisabled = false }) => {
  const p = prod.product;
  const target = p?.id || p?.productId ? p : prod;
  return (
    <MithilaProductCard
      product={target}
      title={prod.title || prod.name || prod.label || 'Product'}
      image={prod.img || prod.image}
      brand={p?.brand || 'MITHILAK'}
      price={p?.price ?? prod.price ?? 0}
      mrp={p?.mrp || prod.mrp}
      discount={p?.discount || prod.discount}
      rating={p?.rating || p?.ratingAvg || 4.7}
      variant="mithilak"
      ctaLabel={ctaLabel}
      ctaDisabled={ctaDisabled}
      onOpen={() => onNavigate(prod)}
      onAddToCart={(_, e) => onAddToCart(prod, e)}
    />
  );
});

// Adapter so shared sections (AlreadyBoughtSection) can render the teal Mithila card
const MithilaBoughtCard = ({ deal, ...rest }) => <MithilaDealCard prod={deal} {...rest} />;


const Mithilak = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const openBanner = useOpenBannerLink();
  const [searchParams, setSearchParams] = useSearchParams();
  const categoryParam = searchParams.get('category');
  const [selectedCategory, setSelectedCategory] = useState(categoryParam || 'You Buy');
  const [showToast, setShowToast] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [mithilaCategories, setMithilaCategories] = useState([]);
  const { fetchHomeSections, homeSections, bannersByFlow } = useVendorStore();
  const homeBanners = bannersByFlow.mithilak;
  // Header categories (chips) created by admin for the Mithilak tab
  const [headerChips, setHeaderChips] = useState([]);
  const adminBanners = (Array.isArray(homeBanners) ? homeBanners : [])
    .filter((b) => b?.imageUrl || b?.image)
    .map((b, idx) => ({
      ...b,
      id: b.id || b._id || `banner-${idx}`,
      imageUrl: b.imageUrl || b.image,
      title: b.title || '',
      linkUrl: b.linkUrl || b.link || '',
    }));

  useEffect(() => {
    if (categoryParam) {
      setSelectedCategory(categoryParam);
    } else {
      setSelectedCategory('You Buy');
    }
  }, [categoryParam]);

  useEffect(() => {
    localStorage.setItem('isMithilakFlow', 'true');
    localStorage.setItem('isQuickShopFlow', 'false');
    localStorage.setItem('isFreshGroceryFlow', 'false');
    window.dispatchEvent(new Event('storage'));
    window.dispatchEvent(new Event('cartUpdated'));
    fetchHomeSections('mithilak').then((data) => {
      setHeaderChips(mapNavChips(data?.chips || []));
    });
  }, [fetchHomeSections]);

  useEffect(() => {
    let cancelled = false;

    getCategories({ commerceFlow: 'mithilak' })
      .then((data) => {
        if (!cancelled) setMithilaCategories(mapMithilaCategoryCards(data));
      })
      .catch(() => {
        if (!cancelled) setMithilaCategories([]);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const triggerToast = (msg) => {
    setToastMessage(msg);
    setShowToast(true);
    setTimeout(() => setShowToast(false), 2000);
  };

  // Build unified header chips: "You Buy" + "Today's Deals" + All Mithila Categories
  const allChips = useMemo(() => {
    const youBuyChip = {
      id: 'for-you',
      label: t('categories.for-you', { defaultValue: 'You Buy' }),
      rawLabel: 'You Buy',
      iconKey: 'ShoppingBag',
    };
    const dealsChip = {
      id: 'deals',
      label: t('auto.todaySSpecialDeals', "Today's Deals"),
      rawLabel: "Today's Deals",
      iconKey: 'Sparkles',
    };

    let baseChips = [];
    if (headerChips && headerChips.length > 0) {
      baseChips = [...headerChips];
    } else if (mithilaCategories && mithilaCategories.length > 0) {
      baseChips = mithilaCategories.map((c) => ({
        id: c.id,
        label: c.name,
        rawLabel: c.name,
        imageUrl: c.img,
      }));
    }

    const hasYouBuy = baseChips.some(
      (c) => c?.id === 'for-you' || String(c?.rawLabel || c?.label || '').trim().toLowerCase() === 'you buy'
    );
    const hasDeals = baseChips.some(
      (c) => /deal/.test(String(c?.rawLabel || c?.label || '').toLowerCase()) || /deal/.test(String(c?.id || '').toLowerCase())
    );

    const result = hasYouBuy ? [...baseChips] : [youBuyChip, ...baseChips];
    if (!hasDeals) {
      result.splice(1, 0, dealsChip);
    }
    return result;
  }, [headerChips, mithilaCategories, t]);

  const isChipActive = useCallback((chip) => {
    const key = String(chip?.rawLabel || chip?.label || chip?.name || '').trim().toLowerCase();
    const id = String(chip?.id || '').trim().toLowerCase();
    const isYouBuy = id === 'for-you' || key === 'you buy';

    if (selectedCategory === 'You Buy' || selectedCategory === 'Home' || !selectedCategory) {
      return isYouBuy;
    }
    if (selectedCategory === "Today's Deals" || selectedCategory === 'Today Deals' || selectedCategory === 'deals') {
      return /deal/.test(key) || /deal/.test(id);
    }
    const selKey = String(selectedCategory).trim().toLowerCase();
    return key === selKey || id === selKey || (chip?.name && String(chip.name).trim().toLowerCase() === selKey);
  }, [selectedCategory]);

  const handleCategorySelect = useCallback((chipOrCat) => {
    window.scrollTo({ top: 0, left: 0, behavior: 'smooth' });
    const raw = chipOrCat?.rawLabel || chipOrCat?.label || chipOrCat?.name || (typeof chipOrCat === 'string' ? chipOrCat : '');
    const id = String(chipOrCat?.id || '').trim().toLowerCase();
    const key = String(raw).trim().toLowerCase();

    if (id === 'for-you' || key === 'you buy' || key === 'home') {
      setSelectedCategory('You Buy');
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        next.delete('category');
        next.delete('subcategory');
        next.delete('parent');
        return next;
      }, { replace: true });
    } else if (/deal/.test(key) || /deal/.test(id)) {
      setSelectedCategory("Today's Deals");
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        next.set('category', "Today's Deals");
        next.delete('subcategory');
        next.delete('parent');
        return next;
      }, { replace: true });
    } else {
      const target = resolveChipCategory(chipOrCat, mithilaCategories);
      // P34: a category opens its own page, exactly like Quick Shop and Fresh & Groceries.
      if (target?.id) {
        openMithilaCategory(navigate, target);
        return;
      }
      const targetName = target?.name || chipOrCat?.name || raw;
      setSelectedCategory(targetName);
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        next.set('category', targetName);
        next.delete('subcategory');
        next.delete('parent');
        return next;
      }, { replace: true });
    }
  }, [mithilaCategories, setSearchParams, navigate]);

  // Combined list of deals for inline display when "Today's Deals" is selected
  const allDealsList = useMemo(() => {
    const deals = homeSections.todaysSpecialDeals || [];
    const top = homeSections.topSelection || [];
    const brands = homeSections.brandsSpotlight || [];
    const combined = [...deals, ...top, ...brands];
    const seen = new Set();
    return combined.filter((item) => {
      const id = item?.id || item?._id || item?.productId;
      if (!id || seen.has(id)) return false;
      seen.add(id);
      return true;
    });
  }, [homeSections]);

  const isYouBuy = selectedCategory === 'You Buy' || selectedCategory === 'Home' || !selectedCategory;
  const isDeals = selectedCategory === "Today's Deals" || selectedCategory === 'Today Deals' || selectedCategory === 'deals';

  return (
    <div className="bg-[#F5F9FA] min-h-screen select-none pb-6">
      {/* 0. Header Categories (same folder-tab pattern as Mithilakart, with in-page switching) */}
      <MithilaHeaderChips
        chips={allChips}
        isChipActive={isChipActive}
        onSelect={handleCategorySelect}
      />

      {/* 1. If Category selected: render CategoryProductsSection inline on the same screen */}
      {!isYouBuy && !isDeals && (
        <div className="px-3 pt-3 max-w-[1600px] mx-auto">
          <button
            type="button"
            onClick={() => handleCategorySelect({ id: 'for-you', label: 'You Buy' })}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 mb-3 rounded-full bg-white border border-[color:var(--ml-primary,#207C8A)]/30 text-[12.5px] font-bold text-[color:var(--ml-primary,#207C8A)] shadow-xs hover:bg-[color:var(--ml-primary,#207C8A)]/5 transition-colors cursor-pointer"
          >
            ← {t('common.backToHome', 'Back to You Buy')}
          </button>
          <Suspense fallback={<div className="py-16 flex justify-center"><div className="w-7 h-7 border-2 border-[color:var(--ml-primary,#207C8A)] border-t-transparent rounded-full animate-spin" /></div>}>
            <CategoryProductsSection
              selectedCategory={selectedCategory}
              onResetToAll={() => handleCategorySelect({ id: 'for-you', label: 'You Buy' })}
            />
          </Suspense>
        </div>
      )}

      {/* 2. If Today's Deals selected: render full Deals grid inline on the same screen */}
      {isDeals && (
        <div className="px-4 py-4 max-w-[1600px] mx-auto">
          <button
            type="button"
            onClick={() => handleCategorySelect({ id: 'for-you', label: 'You Buy' })}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 mb-3 rounded-full bg-white border border-[color:var(--ml-primary,#207C8A)]/30 text-[12.5px] font-bold text-[color:var(--ml-primary,#207C8A)] shadow-xs hover:bg-[color:var(--ml-primary,#207C8A)]/5 transition-colors cursor-pointer"
          >
            ← {t('common.backToHome', 'Back to You Buy')}
          </button>

          <h2 className="text-[18px] md:text-[22px] font-black text-[#3F2A20] tracking-tight mb-4">
            {t('auto.todaySSpecialDeals', "Today's Special Deals")}
          </h2>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 md:gap-4">
            {allDealsList.map((prod) => (
              <div key={prod.id || prod._id} className="flex flex-col">
                <MithilaDealCard
                  prod={prod}
                  onNavigate={(p) => {
                    localStorage.setItem('isMithilakFlow', 'true');
                    localStorage.setItem('isQuickShopFlow', 'false');
                    navigate('/vendor/product-detail', { state: { productId: p.id, product: p.product || p } });
                  }}
                  onAddToCart={async (p, e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    const name = p.title || p.name || p.label || 'Product';
                    const price = p.product?.price ?? p.price ?? 0;
                    const image = p.img || p.image;
                    try {
                      await addProductToCart({
                        id: p.productId || p.product?._id || p.product?.id || p.id,
                        // Same listing + tab the card's − qty + looks up (section products carry them).
                        listingId: p.listingId || p.product?.listingId,
                        marketplaceTab: p.product?.marketplaceTab || 'mithilak',
                        name,
                        price,
                        image,
                      });
                      triggerToast(`${name} added to cart!`);
                    } catch (err) {
                      if (err?.code !== 'LOGIN_REQUIRED') triggerToast(err?.message || t('auto.couldNotAddToCart'));
                    }
                  }}
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3. Default "You Buy" Home View: all sections rendered cleanly with horizontal rows */}
      {isYouBuy && (
        <>
          <SeasonalHero className="mx-4 mt-4" />
          {/* Packages: full cards live inside each package's own category page; the landing page
              introduces them as a slider (below the banner). */}

          <div className="px-4 py-5">
            {/* Hero Promotional Banner */}
            {adminBanners.length > 0 ? (
              <div className="mb-6" data-testid="mithilak-home-banners">
                <PeekBannerCarousel
                  banners={adminBanners}
                  accent="var(--ml-primary,#207C8A)"
                  onOpen={openBanner}
                />
              </div>
            ) : (
              <div className="mb-6 bg-gradient-to-r from-[color:var(--ml-primary,#207C8A)] to-[#5DB6C3] rounded-2xl p-4 text-white relative overflow-hidden shadow-sm flex items-center justify-between h-[165px]">
                <div className="z-10 flex-1 max-w-[65%] flex flex-col justify-center h-full">
                  <span className="bg-white/20 text-white text-[9px] font-bold px-2 py-0.5 rounded-full w-max uppercase tracking-wider">
                    {t('auto.mithilaUtsav')}
                  </span>
                  <h3 className="text-[17px] font-bold mt-2 leading-tight tracking-tight">
                    {t('auto.authenticMithilaArtistry')}
                  </h3>
                  <p className="text-[11.5px] text-white/90 font-medium mt-1">
                    {t('auto.flat20OffOnPaintings')}
                  </p>
                </div>
                <div className="absolute right-0 bottom-0 h-full w-[42%] flex items-end justify-end pointer-events-none overflow-hidden">
                  <img
                    src={bannerIllustration}
                    alt="Mithila Artistry Illustration"
                    className="h-[95%] object-contain object-bottom select-none pr-2" loading="lazy" decoding="async" onError={handleImageError} />
                </div>
              </div>
            )}

            {/* Shop by Categories: In-page navigation on click */}
            {mithilaCategories.length > 0 && (
              <div className="py-2 w-full max-w-[1600px] mx-auto mb-3 md:mb-6">
                <div className="flex justify-between items-center mb-2">
                  <h2 className="text-[16px] md:text-[18px] font-black text-[#3F2A20] tracking-tight">
                    {t('auto.shopByCategories')}
                  </h2>
                  <span
                    onClick={() => navigate('/categories?flow=mithilak', { state: { flow: 'mithilak' } })}
                    className="text-[12.5px] font-bold text-[color:var(--ml-primary,#207C8A)] hover:text-[#17606B] cursor-pointer hover:underline transition-colors"
                  >
                    {t('auto.viewAll')}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 mb-2.5 overflow-x-auto no-scrollbar pb-0.5">
                  <button
                    type="button"
                    onClick={() => handleCategorySelect({ id: 'for-you', label: 'You Buy' })}
                    className="px-3 py-1 rounded-full text-[11.5px] md:text-[12.5px] font-black whitespace-nowrap border bg-[color:var(--ml-primary,#207C8A)] text-white border-[color:var(--ml-primary,#207C8A)] shadow-xs"
                  >
                    {t('auto.allCategories')}
                  </button>
                </div>

                <ScrollRow className="flex items-center gap-2.5 md:gap-4 pb-1.5 pt-0.5 -mx-1 px-1">
                  {mithilaCategories.map((item, idx) => (
                    <div
                      key={item.id || idx}
                      onClick={() => handleCategorySelect({ id: item.id, name: item.name, label: item.name })}
                      className="flex-shrink-0 w-[86px] sm:w-[98px] md:w-[116px] flex flex-col items-center cursor-pointer group active:scale-95 transition-transform"
                    >
                      <div className="w-full aspect-[1/1.22] bg-white border border-[#EADCC9]/60 rounded-[14px] overflow-hidden flex flex-col items-center justify-between p-1.5 md:p-2 shadow-[0_2px_6px_rgba(61,35,20,0.015)] group-hover:shadow-[0_6px_15px_rgba(32,124,138,0.08)] group-hover:border-[color:var(--ml-primary,#207C8A)]/40 transition-all duration-300 transform">
                        <div className="w-full h-[28px] sm:h-[32px] md:h-[36px] flex items-center justify-center px-0.5">
                          <span className="text-[11px] sm:text-[12px] md:text-[13px] font-bold text-[#3F2A20] text-center leading-[1.15] line-clamp-2 break-words">
                            {getDisplayName(item.name)}
                          </span>
                        </div>
                        <div className="w-[86%] aspect-square rounded-[10px] overflow-hidden bg-[#FAF9F5] border border-[#EADCC9]/40 flex items-center justify-center p-0.5 mb-0.5 relative shadow-[inset_0_1px_3px_rgba(0,0,0,0.02)]">
                          {item.img ? (
                            <img
                              src={item.img}
                              alt={item.name}
                              onError={handleImageError}
                              className="w-full h-full object-cover rounded-[11px] group-hover:scale-[1.04] transition-transform duration-500" loading="lazy" decoding="async" />
                          ) : (
                            <span className="text-[12px] font-black text-[color:var(--ml-primary,#207C8A)]">{item.name.charAt(0)}</span>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </ScrollRow>
              </div>
            )}

            {/* Customisable packages: introduction slider (below Shop by Categories) */}
            <Suspense fallback={null}>
              <PackageIntroSlider marketplaceTab="mithilak" className="mb-6 w-full max-w-[1600px] mx-auto" />
            </Suspense>

            {/* Purohit & Ritual Services */}
            <LazySection height="240px">
              <Suspense fallback={null}>
                <PurohitSection />
              </Suspense>
            </LazySection>

            {/* Already Bought Products (authenticated customers with purchases only) */}
            <div className="mb-6 md:mb-8 empty:hidden">
              <AlreadyBoughtSection CardComponent={MithilaBoughtCard} />
            </div>

            {/* Trending This Week Section (Horizontal Row) */}
            <div className="mb-6 md:mb-8 w-full md:max-w-[1600px] md:mx-auto">
              <TrendingThisWeek theme="mithilak" />
            </div>

            {/* Today's Special Deals / Best Sellers Section (Horizontal Row) */}
            <div className="md:max-w-[1600px] md:mx-auto md:w-full mb-6 md:mb-8">
              <div className="flex items-center justify-between mb-4 px-1">
                <h2 className="text-[17px] font-bold text-[#3F2A20] leading-none">
                  <HeadingWithMedia
                    media={homeSections.sectionMeta?.todaysSpecialDeals?.titleMedia}
                    size="md"
                  >
                    {homeSections.sectionMeta?.todaysSpecialDeals?.title || t('auto.todaySSpecialDeals')}
                  </HeadingWithMedia>
                </h2>
                <span
                  onClick={() => handleCategorySelect({ id: 'deals', label: "Today's Deals" })}
                  className="text-[12px] text-[color:var(--ml-primary,#207C8A)] font-bold cursor-pointer hover:underline flex items-center gap-0.5"
                >
                  {t('common.viewAll')} <ChevronRight size={13} strokeWidth={2.5} className="inline-block" />
                </span>
              </div>

              {/* Horizontal Scrolling Single Row */}
              <ScrollRow className="flex items-stretch gap-3 md:gap-4 snap-x pb-2 pt-1 -mx-1 px-1">
                {(homeSections.todaysSpecialDeals?.length ? homeSections.todaysSpecialDeals : (homeSections.topSelection?.length ? homeSections.topSelection : homeSections.brandsSpotlight || [])).map((prod) => (
                  <div key={prod.id} className="w-[165px] sm:w-[195px] md:w-[220px] flex-shrink-0 snap-start flex flex-col">
                    <MithilaDealCard
                      prod={prod}
                      onNavigate={(p) => {
                        localStorage.setItem('isMithilakFlow', 'true');
                        localStorage.setItem('isQuickShopFlow', 'false');
                        navigate('/vendor/product-detail', { state: { productId: p.id, product: p.product || p } });
                      }}
                      onAddToCart={async (p, e) => {
                        e.stopPropagation();
                        e.preventDefault();
                        const name = p.title || p.name || p.label || 'Product';
                        const price = p.product?.price ?? p.price ?? 0;
                        const image = p.img || p.image;
                        try {
                          await addProductToCart({
                            id: p.productId || p.product?._id || p.product?.id || p.id,
                            listingId: p.listingId || p.product?.listingId,
                            marketplaceTab: p.product?.marketplaceTab || 'mithilak',
                            name,
                            price,
                            image,
                          });
                          triggerToast(`${name} added to cart!`);
                        } catch (err) {
                          if (err?.code !== 'LOGIN_REQUIRED') triggerToast(err?.message || t('auto.couldNotAddToCart'));
                        }
                      }}
                    />
                  </div>
                ))}
              </ScrollRow>
            </div>

            {/* Top Selection Section (Horizontal Row) */}
            {homeSections.topSelection?.length > 0 && (
              <div className="mb-5 md:mb-8">
                <LazySection height="360px">
                  <Suspense fallback={null}>
                    <TopSelection items={homeSections.topSelection} horizontal={true} />
                  </Suspense>
                </LazySection>
              </div>
            )}

            {/* Brands / Artisans Spotlight Section (Horizontal Row) */}
            {(homeSections.brandsSpotlight?.length > 0 || homeSections.topSelection?.length > 0) && (
              <div className="mb-5 md:mb-8">
                <LazySection height="320px">
                  <Suspense fallback={null}>
                    <BrandsSpotlight items={homeSections.brandsSpotlight?.length ? homeSections.brandsSpotlight : homeSections.topSelection} horizontal={true} />
                  </Suspense>
                </LazySection>
              </div>
            )}

            {/* Best Quality Guaranteed Section (Horizontal Row) */}
            {(homeSections.bestQualityGuaranteed?.length > 0 || homeSections.bestQuality?.length > 0 || homeSections.topSelection?.length > 0) && (
              <div className="mb-5 md:mb-8">
                <LazySection height="360px">
                  <Suspense fallback={null}>
                    <BestQuality items={homeSections.bestQualityGuaranteed?.length ? homeSections.bestQualityGuaranteed : (homeSections.bestQuality?.length ? homeSections.bestQuality : homeSections.topSelection)} horizontal={true} />
                  </Suspense>
                </LazySection>
              </div>
            )}
          </div>
        </>
      )}

      {/* Toast Notification */}
      {showToast && (
        <div className="fixed bottom-[calc(96px+var(--safe-bottom))] left-1/2 -translate-x-1/2 z-[2000] bg-slate-900 text-white px-6 py-3 rounded-full text-[13px] font-bold shadow-2xl animate-in fade-in slide-in-from-bottom-4 duration-300">
          {toastMessage}
        </div>
      )}
    </div>
  );
};

export default Mithilak;
