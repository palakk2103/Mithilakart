import CartQtyControl from '../components/common/CartQtyControl';
import SeasonalHero from '../../../shared/components/SeasonalHero';
import React, { useState, useEffect, useLayoutEffect, useMemo, useCallback, useRef, Suspense } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import ShareButton from '../components/common/ShareButton';
import useWishlistToggle from '../hooks/useWishlistToggle';
import { ShoppingBag, Sparkles, Gift, Monitor, Gem, Shirt, Gamepad2, BookOpen, Zap, ChevronRight, MoreHorizontal, Heart, Star } from 'lucide-react';
import SEO from '../../../shared/components/SEO';
import { getHeaderChipIcon } from '../../../shared/constants/headerChipIcons';
import lazyWithRetry from '../../../shared/utils/lazyWithRetry';

// Import Home Components (above-the-fold eager, below-the-fold/on-demand lazy)
import LazySection from '../components/vendor/home/LazySection';
import SubCategoryGrid from '../components/vendor/home/SubCategoryGrid';
import TrendingThisWeek from '../components/vendor/home/TrendingThisWeek';
import AlreadyBoughtSection from '../components/vendor/home/AlreadyBoughtSection';
import BannerCarousel from '../components/vendor/BannerCarousel';

const TopSelection = lazyWithRetry(() => import('../components/vendor/home/TopSelection'));
const BrandsSpotlight = lazyWithRetry(() => import('../components/vendor/home/BrandsSpotlight'));
const BestQuality = lazyWithRetry(() => import('../components/vendor/home/BestQuality'));
const CategoryProductsSection = lazyWithRetry(() => import('../components/vendor/CategoryProductsSection'));

// Banner Assets

import useVendorStore from '../../../store/useVendorStore';
import toast from 'react-hot-toast';
import { addProductToCart } from '../utils/cartUtils';
import { mapHomeBanners, mapNavChips } from '../utils/mappers';
import { openMithilakartCategory, resolveChipCategory } from '../utils/categoryLandingNav';
import { useTranslation } from 'react-i18next';
import { tName } from '../../../shared/utils/translateName';
import { useLanguage } from '../../../shared/context/LanguageContext';
import { handleImageError } from '../../../shared/utils/imageUtils';

// Single category chip — extracted so the visible row, the hidden measuring row,
// and the width calculations all render the exact same markup.
// Blinkit-style "folder" tab: thumbnail + name side by side. The active tab is
// taller, has a border on top/left/right only and curved feet, so it flows into
// the panel line underneath like a file-folder tab.
const TAB_BG = '#EEF6E8';           // bar + selected tab fill (same, so they merge) — Mithilakart green tint
const TAB_LINE = '#8DB27A';         // selected tab outline + strip baseline — brand green
const TAB_IDLE_FILL = '#E0EED4';    // unselected tab fill (slightly deeper tint, like the reference)
const TAB_IDLE_LINE = '#C6DDB3';    // unselected tab outline
const TAB_EDGE_W = 16;              // width of each slanted side
const TAB_W = 116;                  // every tab is the same width
const TAB_PAD_X = 8;                // inner left/right space of each tab
const TAB_OVERLAP = 8;              // neighbouring tabs overlap at their feet

// One slanted folder side (left). Right side is the same SVG mirrored.
// Foot curves out along the baseline, side slopes up, top corner rounds in.
const FolderEdge = ({ h, fill, stroke, mirror }) => {
  const W = TAB_EDGE_W;
  const b = h - 0.5;
  const curve = `M0,${b} C5,${b} 6,${h - 3} 7,${h - 10} L11,12 Q13,0.5 ${W},0.5`;
  return (
    <svg
      width={W}
      height={h}
      viewBox={`0 0 ${W} ${h}`}
      className="flex-shrink-0 block"
      style={mirror ? { transform: 'scaleX(-1)' } : undefined}
      aria-hidden="true"
    >
      <path d={`${curve} L${W + 1},0.5 L${W + 1},${h} L0,${h} Z`} fill={fill} />
      <path d={curve} fill="none" stroke={stroke} strokeWidth="1" />
    </svg>
  );
};

const CategoryChip = ({ cat, active, onClick, buttonRef, ...rest }) => {
  const h = active ? 50 : 44;
  const fill = active ? TAB_BG : TAB_IDLE_FILL;
  const stroke = active ? TAB_LINE : TAB_IDLE_LINE;
  return (
    <button
      type="button"
      ref={buttonRef}
      onClick={onClick}
      aria-pressed={active}
      {...rest}
      className={`relative flex-shrink-0 -ml-2.5 first:ml-0 cursor-pointer outline-none transition-[height] duration-200 ${
        active ? 'z-10' : 'hover:brightness-[0.98]'
      }`}
      style={{ height: h, width: TAB_W }}
    >
      {/* Folder shape: slanted left side + top edge + slanted right side */}
      <span className="absolute inset-0 flex pointer-events-none" aria-hidden="true">
        <FolderEdge h={h} fill={fill} stroke={stroke} />
        <span className="flex-1 -mx-px" style={{ backgroundColor: fill, borderTop: `1px solid ${stroke}` }} />
        <FolderEdge h={h} fill={fill} stroke={stroke} mirror />
        {/* Only unselected tabs get a bottom line — the selected tab stays open at the bottom */}
        {!active && <span className="absolute left-0 right-0 bottom-0 h-px" style={{ backgroundColor: TAB_LINE }} />}
      </span>

      <span className="relative h-full w-full flex items-center gap-1.5" style={{ paddingLeft: TAB_PAD_X, paddingRight: TAB_PAD_X }}>
      <span className="w-[30px] h-[30px] rounded-[9px] overflow-hidden flex items-center justify-center flex-shrink-0 text-[#3E5A44] [&_svg]:w-[18px] [&_svg]:h-[18px]">
        {cat.isYouBuy ? (
          <svg viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 2C9.5 2 7.5 4 7.5 6.5H9c0-1.7 1.3-3 3-3s3 1.3 3 3h1.5C16.5 4 14.5 2 12 2z" />
            <path d="M5 6.5h14c1.1 0 2 .9 2 2v11c0 1.1-.9 2-2 2H5c-1.1 0-2-.9-2-2v-11c0-1.1.9-2 2-2z" />
            <path d="M12 16.8s-2.2-1.8-2.7-2.3c-.7-.7-1-1.3-1-1.8 0-1.2 1-2.2 2.2-2.2.7 0 1.3.4 1.5 1 .2-.6.8-1 1.5-1 1.2 0 2.2 1 2.2 2.2 0 .5-.3 1.1-1 1.8-.5.5-2.7 2.3-2.7 2.3z" fill="white" />
          </svg>
        ) : cat.imageUrl ? (
          <img src={cat.imageUrl} alt="" className="w-full h-full object-cover" loading="lazy" decoding="async" onError={handleImageError} />
        ) : (
          cat.icon
        )}
      </span>

      <span
        className={`text-[11.5px] leading-[1.15] tracking-tight text-left flex-1 min-w-0 whitespace-normal break-words line-clamp-2 ${
          active ? 'font-extrabold text-[#3E5A44]' : 'font-semibold text-[#3F2A20]'
        }`}
      >
        {cat.label}
      </span>
      </span>
    </button>
  );
};

// Mithila Decorative Corner Flower
const CornerFlower = () => (
  <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-[10px] h-[10px] md:w-[13px] md:h-[13px] opacity-85 select-none pointer-events-none">
    <path d="M12 2C13 4.5 13 4.5 12 7C11 4.5 11 4.5 12 2Z" fill="#65B842" />
    <path d="M12 22C13 19.5 13 19.5 12 17C11 19.5 11 19.5 12 22Z" fill="#65B842" />
    <path d="M2 12C4.5 13 4.5 13 7 12C4.5 11 4.5 11 2 12Z" fill="#65B842" />
    <path d="M22 12C19.5 13 19.5 13 17 12C19.5 11 19.5 11 22 12Z" fill="#65B842" />
    <circle cx="12" cy="8.5" r="2.2" fill="#E67E22" />
    <circle cx="12" cy="15.5" r="2.2" fill="#E67E22" />
    <circle cx="8.5" cy="12" r="2.2" fill="#E67E22" />
    <circle cx="15.5" cy="12" r="2.2" fill="#E67E22" />
    <circle cx="12" cy="12" r="2.4" fill="#D35400" />
    <circle cx="12" cy="12" r="0.8" fill="#FFF" />
  </svg>
);

// Mithila Bottom Flourish Divider
const CardBottomDivider = () => (
  <div className="w-full flex items-center justify-center my-1 select-none pointer-events-none">
    <svg viewBox="0 0 120 24" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-[65px] md:w-[85px] h-auto">
      <path d="M45 12 C35 14, 20 15, 10 12" stroke="#65B842" strokeWidth="1.2" strokeLinecap="round" fill="none" />
      <path d="M35 13 C34 11, 31 11, 30 12.5" fill="#65B842" />
      <circle cx="32" cy="14.5" r="1.2" fill="#D35400" />
      <path d="M75 12 C85 14, 100 15, 110 12" stroke="#65B842" strokeWidth="1.2" strokeLinecap="round" fill="none" />
      <path d="M85 13 C86 11, 89 11, 90 12.5" fill="#65B842" />
      <circle cx="88" cy="14.5" r="1.2" fill="#D35400" />
      <circle cx="60" cy="12" r="3.5" fill="#E67E22" />
      <circle cx="60" cy="5.5" r="2.2" fill="#D35400" />
      <circle cx="60" cy="18.5" r="2.2" fill="#D35400" />
      <circle cx="53.5" cy="12" r="2.2" fill="#D35400" />
      <circle cx="66.5" cy="12" r="2.2" fill="#D35400" />
    </svg>
  </div>
);

// Styled Product Card matching the reference image layout and structure
const TodaysDealCard = React.memo(({ deal, onNavigate, onAddToCart, ctaLabel, ctaDisabled = false }) => {
  const { t } = useTranslation();
  const { isWishlisted: checkWishlisted, toggle: toggleWishlist } = useWishlistToggle();
  const wishlistTarget = deal.product?.id || deal.product?.productId ? deal.product : deal;
  const isWishlisted = checkWishlisted(wishlistTarget);
  const title = deal.title || deal.name;
  const brand = deal.product?.brand || 'MITHILAKART';
  const price = deal.product?.price ?? deal.price;
  const mrp = deal.product?.mrp;
  const discount = deal.product?.discount || (mrp && price && mrp > price ? `${Math.round(((mrp - price) / mrp) * 100)}% OFF` : null);
  const rating = deal.product?.rating || deal.product?.ratingAvg || 4.6;

  return (
    <div
      onClick={() => onNavigate(deal)}
      className="flex flex-col cursor-pointer group w-full h-full relative bg-[#FFFDF9] border border-[#EADCC9]/70 rounded-[18px] md:rounded-[24px] p-2 md:p-3 shadow-[0_2px_8px_rgba(61,35,20,0.015)] hover:shadow-[0_6px_18px_rgba(61,35,20,0.04)] hover:border-[#3E5A44]/35 transition-all duration-300 transform select-none justify-between"
    >
      {/* Inner Decorative Dashed Border */}
      <div className="absolute inset-0.5 md:inset-1 pointer-events-none border border-dashed border-[#D35400]/20 rounded-[15px] md:rounded-[20px]" />

      {/* Corner Ornaments */}
      <div className="absolute top-0.5 left-0.5 md:top-1 md:left-1 z-10"><CornerFlower /></div>
      <div className="absolute top-0.5 right-0.5 md:top-1 md:right-1 z-10"><CornerFlower /></div>
      <div className="absolute bottom-0.5 left-0.5 md:bottom-1 md:left-1 z-10"><CornerFlower /></div>
      <div className="absolute bottom-0.5 right-0.5 md:bottom-1 md:right-1 z-10"><CornerFlower /></div>

      {/* Product Image Section */}
      <div className="relative aspect-square rounded-[14px] md:rounded-[18px] overflow-hidden bg-white/50 border border-[#EADCC9]/40 p-1">
        <img
          src={deal.img}
          alt={title}
          className="w-full h-full object-cover rounded-[11px] md:rounded-[15px] group-hover:scale-[1.04] transition-transform duration-500"
          loading="lazy" onError={handleImageError} />

        <ShareButton product={wishlistTarget} size={11} className="absolute top-9 right-1.5 md:top-11 md:right-2 z-10 !w-6 !h-6 md:!w-7 md:!h-7" />
        {/* Wishlist Heart Button */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            toggleWishlist({ ...wishlistTarget, image: wishlistTarget.image || deal.img, title: wishlistTarget.title || title });
          }}
          className="absolute top-1.5 right-1.5 md:top-2 md:right-2 w-6 h-6 md:w-7 md:h-7 rounded-full bg-white/90 backdrop-blur-xs shadow-sm flex items-center justify-center text-slate-700 hover:text-red-500 z-10 transition-all duration-200 active:scale-85"
        >
          <Heart
            size={11}
            className={`transition-colors ${isWishlisted ? 'fill-red-500 stroke-red-500 text-red-500' : 'stroke-[#3F2A20] fill-none'}`}
          />
        </button>

        {/* Discount Badge */}
        {discount && (
          <div className="absolute top-1.5 left-1.5 bg-[#3E5A44] text-white text-[7.5px] md:text-[8.5px] font-black px-1.5 py-0.5 rounded shadow-2xs leading-none z-10">
            {tName(discount)}
          </div>
        )}

        {/* Rating Badge */}
        {rating > 0 && (
          <div className="absolute bottom-1 left-1 md:bottom-2 md:left-2 flex items-center gap-0.5 bg-white/95 backdrop-blur-xs px-1.5 py-0.5 rounded-[4px] shadow-xs border border-[#EADCC9]/30">
            <span className="text-[8px] md:text-[9.5px] font-black text-slate-800">{rating}</span>
            <Star size={7} fill="currentColor" className="text-amber-500 stroke-none" />
          </div>
        )}
      </div>

      {/* Details Section */}
      <div className="pt-2 pb-0.5 px-0.5 relative z-10 flex flex-col justify-between flex-1">
        <div>
          <span className="text-slate-400 text-[8.5px] md:text-[9.5px] font-bold block uppercase tracking-wider">{brand}</span>
          <h3 className="text-[11px] md:text-[13px] font-black text-[#3F2A20] line-clamp-1 leading-tight mt-0.5">
            {title}
          </h3>

          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-[12px] md:text-[14px] font-black text-slate-900">₹{price}</span>
            {mrp && (
              <span className="text-[9px] md:text-[10px] text-gray-400 line-through font-semibold">₹{mrp}</span>
            )}
          </div>
        </div>

        {/* Add to Cart Button */}
        <div className="mt-2.5 flex items-center justify-center w-full pt-1 border-t border-[#EADCC9]/40">
          <CartQtyControl product={wishlistTarget} className="w-full" disabled={ctaDisabled} disabledLabel={ctaLabel} onAdd={(e) => onAddToCart(deal, e)} />
        </div>

        <CardBottomDivider />
      </div>
    </div>
  );
});

// You Buy product sections show at most this many products (client request: 10-12).
const MAX_SECTION_PRODUCTS = 12;

const Home = () => {
  const { t } = useTranslation();
  const { currentLanguage } = useLanguage();
  const [activeTab, setActiveTab] = useState('You Buy');
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const categoryParam = searchParams.get('category');
  const { selectedCategory, setSelectedCategory, homeSections, homeCategories, bannersByFlow, homeChips, homeError, fetchHomeSections } = useVendorStore();
  const homeBanners = bannersByFlow.standard;

  useEffect(() => {
    fetchHomeSections('standard');
  }, [fetchHomeSections, currentLanguage]);

  useEffect(() => {
    if (categoryParam) {
      setSelectedCategory(categoryParam);
      setActiveTab(categoryParam);
    }
  }, [categoryParam, setSelectedCategory]);

  const categoryBanners = useMemo(() => {
    const fallbackBanners = [
      { id: 'g1', image: '/Gemini_Generated_Image_pxcb6vpxcb6vpxcb.png', title: t('home.fbShopMore') },
      { id: 'g2', image: '/Gemini_Generated_Image_rhy76srhy76srhy7.png', title: t('home.fbAuthentic') },
      { id: 'g3', image: '/Gemini_Generated_Image_unwuxnunwuxnunwu.png', title: t('home.fbHeritage') },
      { id: 'g4', image: '/Gemini_Generated_Image_xaqtwqxaqtwqxaqt.png', title: t('home.fbFestival') }
    ];

    // Only fall back to the built-in images when the request FAILED. If the admin has no active
    // banners the list is genuinely empty — showing placeholders there looked like "old banners came back".
    let homeBannerList;
    if (Array.isArray(homeBanners)) {
      homeBannerList = homeBanners.length ? mapHomeBanners(homeBanners) : [];
    } else {
      homeBannerList = homeError ? fallbackBanners : []; // still loading → render nothing, no flash of placeholders
    }

    return {
      'Home': homeBannerList,
      'You Buy': homeBannerList,
      'Toys': homeBannerList,
      'Beauty': homeBannerList,
      'Art. Jewellery': homeBannerList,
      '1g Gold': homeBannerList,
      'Cosmetics': homeBannerList,
      'Fashion': homeBannerList
    };
  }, [homeBanners, homeError, t]);

  const mainCategoriesList = useMemo(() => {
    const iconMap = {
      'You Buy': <ShoppingBag size={18} className="text-[#3E5A44]" />,
      Fashion: <Shirt size={18} className="text-[#3E5A44]" />,
      Beauty: <Sparkles size={18} className="text-[#3E5A44]" />,
      'Beauty & Care': <Sparkles size={18} className="text-[#3E5A44]" />,
      Electronics: <Monitor size={18} className="text-[#3E5A44]" />,
      Jewellery: <Gem size={18} className="text-[#3E5A44]" />,
      Toys: <Gamepad2 size={18} className="text-[#3E5A44]" />,
      'Kids & Toys': <Gamepad2 size={18} className="text-[#3E5A44]" />,
      Stationery: <BookOpen size={18} className="text-[#3E5A44]" />,
      Gifting: <Gift size={18} className="text-[#3E5A44]" />,
      Electrical: <Zap size={18} className="text-[#3E5A44]" />,
    };

    const chipsSource = (homeChips && homeChips.length > 0) ? homeChips : [
      { id: 'for-you', label: 'You Buy' },
      { id: 'fashion', label: 'Fashion' },
      { id: 'beauty', label: 'Beauty' },
      { id: 'electronics', label: 'Electronics' },
      { id: 'jewellery', label: 'Jewellery' },
      { id: 'toys', label: 'Toys' },
      { id: 'stationery', label: 'Stationery' },
      { id: 'gifting', label: 'Gifting' },
      { id: 'electrical', label: 'Electrical' },
    ];

    return mapNavChips(chipsSource).map((chip) => {
      const raw = chip.rawLabel || chip.label;
      const isYouBuy = raw === 'You Buy' || chip.label === 'You Buy' || chip.id === 'for-you';
      const label = isYouBuy 
        ? t('categories.for-you', { defaultValue: chip.label || 'You Buy' })
        : (chip.label ? tName(chip.label) : t(`categories.${chip.id}`, { defaultValue: raw }));

      // Admin-selected React icon (dynamic, works for any newly created
      // header category chip) takes priority; legacy hardcoded lookup and
      // the generic bag icon remain as fallbacks for chips without one.
      const DynamicIcon = getHeaderChipIcon(chip.iconKey);
      const icon = DynamicIcon
        ? <DynamicIcon size={18} className="text-[#3E5A44]" />
        : (iconMap[raw] || iconMap[chip.id] || <ShoppingBag size={18} className="text-[#3E5A44]" />);

      return {
        id: chip.id,
        rawLabel: raw,
        label,
        isYouBuy,
        imageUrl: chip.imageUrl,
        icon,
      };
    });
  }, [homeChips, t]);

  const isCategoryActive = useCallback((cat) => {
    const raw = cat.rawLabel || cat.label;
    const isDefault = selectedCategory === 'You Buy' || selectedCategory === 'Home' || !selectedCategory;
    if (cat.isYouBuy || raw === 'You Buy' || cat.label === 'सभी' || cat.label === 'सभ' || cat.id === 'for-you') {
      return isDefault;
    }
    return selectedCategory === raw || selectedCategory === cat.label || selectedCategory === cat.id;
  }, [selectedCategory]);

  const handleCategoryClick = useCallback((cat) => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    if (document.documentElement) document.documentElement.scrollTop = 0;
    if (document.body) document.body.scrollTop = 0;
    const raw = cat.rawLabel || cat.label;
    if (cat.isYouBuy || raw === 'You Buy' || cat.label === 'सभी' || cat.label === 'सभ' || cat.id === 'for-you') {
      setSelectedCategory('You Buy');
      setActiveTab('You Buy');
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        next.delete('category');
        return next;
      }, { replace: true });
    } else if (/deal/i.test(raw) || /deal/i.test(String(cat.id || ''))) {
      setSelectedCategory(raw);
      setActiveTab(raw);
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        next.set('category', raw);
        return next;
      }, { replace: true });
    } else {
      const target = resolveChipCategory(cat, homeCategories || []);
      if (target?.id) {
        openMithilakartCategory(navigate, target);
        return;
      }
      setSelectedCategory(raw);
      setActiveTab(raw);
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        next.set('category', raw);
        return next;
      }, { replace: true });
    }
  }, [setSelectedCategory, setSearchParams, homeCategories, navigate]);

  // ── "More" button: last item of the horizontally scrolling chip track ──
  // All categories render in the scroll track; "More" sits after them and opens a
  // popup listing every category.
  const moreButtonRef = useRef(null);
  const moreMenuRef = useRef(null);
  const [moreOpen, setMoreOpen] = useState(false);
  const [moreMenuPos, setMoreMenuPos] = useState({ top: 0, left: 0 });

  // Close the "More" dropdown on outside click, Escape, or page scroll (ignoring scroll inside the menu itself)
  useEffect(() => {
    if (!moreOpen) return;

    const handlePointerDown = (e) => {
      if (
        (moreMenuRef.current && (moreMenuRef.current === e.target || moreMenuRef.current.contains(e.target))) ||
        (moreButtonRef.current && (moreButtonRef.current === e.target || moreButtonRef.current.contains(e.target)))
      ) {
        return;
      }
      setMoreOpen(false);
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setMoreOpen(false);
    };
    const handleScroll = (e) => {
      // Do not close if the scroll event occurred inside the dropdown menu itself
      if (
        moreMenuRef.current &&
        (e.target === moreMenuRef.current || moreMenuRef.current.contains(e.target))
      ) {
        return;
      }
      setMoreOpen(false);
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('scroll', handleScroll, true);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('scroll', handleScroll, true);
    };
  }, [moreOpen]);

  const toggleMoreMenu = useCallback(() => {
    if (!moreOpen && moreButtonRef.current) {
      const rect = moreButtonRef.current.getBoundingClientRect();
      const menuWidth = 220;
      const margin = 12;
      const left = Math.min(
        Math.max(rect.right - menuWidth, margin),
        window.innerWidth - menuWidth - margin
      );
      setMoreMenuPos({ top: rect.bottom + 8, left });
    }
    setMoreOpen((prev) => !prev);
  }, [moreOpen]);

  // ── Two swipeable screens of chips; the rest go into "More" ──
  // Screen 1: as many chips as fit the device width (no More button).
  // Screen 2 (reached by horizontal scroll): the next chips that fit, with "More" at the end.
  // A hidden measuring row renders every chip (and the More button) so we know real widths.
  const chipRowRef = useRef(null);
  const [pageCounts, setPageCounts] = useState(null); // { first, second } — null = show all until measured

  useLayoutEffect(() => {
    const row = chipRowRef.current;
    if (!row) return undefined;

    // All tabs share one width, so "how many fit on a screen" is simple maths.
    // Tabs that fit ~3 screens are shown, the last screen ends with "More"; the rest go in More.
    const compute = () => {
      const total = mainCategoriesList.length;
      const available = row.clientWidth - 20; // strip has pl-1 + pr-4
      const step = TAB_W - TAB_OVERLAP;
      const perScreen = Math.max(1, Math.floor((available - TAB_W) / step) + 1);
      // Folder tabs are wide, so allow ~3 screens of scrolling before "More"
      if (total <= perScreen * 3) {
        setPageCounts({ first: Math.min(perScreen, total), second: Math.max(total - perScreen, 0) });
        return;
      }
      setPageCounts({ first: perScreen, second: Math.max(perScreen * 2 - 1, 1) });
    };

    compute();
    const ro = new ResizeObserver(compute);
    ro.observe(row);
    return () => ro.disconnect();
  }, [mainCategoriesList]);

  const shownCount = pageCounts ? pageCounts.first + pageCounts.second : mainCategoriesList.length;
  const hiddenChipsList = mainCategoriesList.slice(shownCount);
  const showMore = hiddenChipsList.length > 0;

  return (
    <>
      <SEO
        title={t('home.seoTitle')}
        description={t('home.seoDescription')}
        path="/home"
      />
    <div className="pb-2 bg-transparent text-primary-dark">
      {/* 1. TOP HORIZONTAL CATEGORY ROW (Sticky Header Categories on Scroll) */}
      <div
        className="sticky top-[var(--mobile-header-height,170px)] md:top-[var(--desktop-header-height,57px)] z-40 pt-1 mb-2 transition-all duration-200"
        style={{ backgroundColor: TAB_BG }}
      >
        <div
          ref={chipRowRef}
          data-testid="category-chip-row"
          className="relative overflow-x-auto no-scrollbar"
          style={{ WebkitOverflowScrolling: 'touch' }}
        >
          {/* Folder-tab strip: the bottom line is the "panel" edge the active tab opens into */}
          <div
            className="relative flex items-end pl-1 pr-4 pt-0 w-max min-w-full md:justify-center"
          >
            {mainCategoriesList.slice(0, shownCount).map((cat, idx) => (
              <CategoryChip
                key={cat.id ?? idx}
                cat={cat}
                active={isCategoryActive(cat)}
                onClick={(e) => {
                  e.currentTarget.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
                  handleCategoryClick(cat);
                }}
              />
            ))}
            {showMore && (
              <CategoryChip
                buttonRef={moreButtonRef}
                cat={{ id: 'more', label: t('common.more'), icon: <MoreHorizontal size={22} /> }}
                active={Boolean(moreOpen || hiddenChipsList.some((c) => isCategoryActive(c)))}
                onClick={toggleMoreMenu}
                aria-haspopup="true"
                aria-expanded={moreOpen}
                aria-label={t('home.moreCategories')}
              />
            )}
          </div>
        </div>
      </div>

      {/* "More" categories dropdown — fixed-positioned so it is never clipped by the
          horizontally-scrolling chip row, and repositions near screen edges. */}
      {moreOpen && hiddenChipsList.length > 0 && (
        <div
          ref={moreMenuRef}
          role="menu"
          aria-label={t('home.moreCategories')}
          className="fixed z-[70] w-[220px] overflow-y-auto overscroll-contain touch-pan-y rounded-2xl border border-[#EADCC9] bg-white shadow-[0_12px_30px_rgba(63,42,32,0.18)] p-2"
          style={{
            top: moreMenuPos.top,
            left: moreMenuPos.left,
            maxHeight: `min(70vh, calc(100dvh - ${moreMenuPos.top + 76}px))`,
            WebkitOverflowScrolling: 'touch',
          }}
        >
          {hiddenChipsList.map((cat, idx) => {
            const active = isCategoryActive(cat);
            return (
              <button
                key={cat.id ?? `more-${idx}`}
                type="button"
                role="menuitem"
                onClick={() => {
                  handleCategoryClick(cat);
                  setMoreOpen(false);
                }}
                className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left text-[12.5px] font-bold transition-colors cursor-pointer ${
                  active ? 'bg-[#3E5A44]/10 text-[#3E5A44]' : 'text-[#3F2A20] hover:bg-[#FFF8EE]'
                }`}
              >
                <span className="w-7 h-7 rounded-full bg-[#EADCC9]/25 flex items-center justify-center flex-shrink-0 text-[#3E5A44]">
                  {cat.imageUrl ? (
                    <img src={cat.imageUrl} alt={cat.label} className="w-4 h-4 object-contain rounded-full" loading="lazy" decoding="async" onError={handleImageError} />
                  ) : (
                    cat.icon
                  )}
                </span>
                <span className="truncate">{cat.label}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* 2. HERO BANNER CAROUSEL (Auto-scrolling Banner Section) */}
      {(selectedCategory === 'You Buy' || selectedCategory === 'Home') && <SeasonalHero />}
      {(selectedCategory === 'You Buy' || selectedCategory === 'Home') && (
        <div className="px-3 mb-5 md:mb-8">
          <BannerCarousel banners={categoryBanners[selectedCategory] || categoryBanners['Home']} />
        </div>
      )}


      {/* 3. SHOP BY CATEGORIES SECTION */}
      {(selectedCategory === 'You Buy' || selectedCategory === 'Home') && (
        <div className="mb-5 md:mb-8">
          <SubCategoryGrid />
        </div>
      )}

      {/* 3b. ALREADY BOUGHT PRODUCTS (authenticated customers with purchases only) */}
      {(selectedCategory === 'You Buy' || selectedCategory === 'Home') && (
        <div className="mb-5 md:mb-8 empty:hidden">
          <AlreadyBoughtSection CardComponent={TodaysDealCard} />
        </div>
      )}

      {/* 4. TRENDING THIS WEEK SECTION */}
      {(selectedCategory === 'You Buy' || selectedCategory === 'Home') && (
        <div className="mb-5 md:mb-8">
          <TrendingThisWeek theme="default" maxItems={MAX_SECTION_PRODUCTS} />
        </div>
      )}

      {/* 5. TODAY'S SPECIAL DEALS SECTION */}
      {(selectedCategory === 'You Buy' || selectedCategory === 'Home') && (
        <div className="py-2 px-3 w-full max-w-[1600px] mx-auto select-none mb-5 md:mb-8">
          <div className="flex justify-between items-center mb-3.5 px-1">
            <h2 className="text-[15.5px] font-black text-[#3F2A20] tracking-tight">
              {t('home.todaysSpecialDeals')}
            </h2>
            <span
              onClick={() => navigate('/deals', {
                state: {
                  deals: homeSections.todaysSpecialDeals?.length ? homeSections.todaysSpecialDeals : homeSections.brandsSpotlight || [],
                  title: t('home.todaysSpecialDeals')
                }
              })}
              className="text-[11.5px] font-bold text-[#3E5A44] hover:underline cursor-pointer flex items-center gap-0.5"
            >
              {t('common.viewAll')} <ChevronRight size={13} strokeWidth={2.5} className="inline-block" />
            </span>
          </div>

          <div className="flex items-stretch gap-3 md:gap-4 overflow-x-auto no-scrollbar scroll-smooth snap-x pb-2 pt-1 -mx-1 px-1">
            {(homeSections.todaysSpecialDeals?.length ? homeSections.todaysSpecialDeals : homeSections.brandsSpotlight || []).slice(0, MAX_SECTION_PRODUCTS).map((deal) => (
              <div key={deal.id} className="w-[165px] sm:w-[195px] md:w-[220px] flex-shrink-0 snap-start flex flex-col">
                <TodaysDealCard
                  deal={deal}
                  onNavigate={(d) => navigate('/product-detail', { state: { productId: d.id, product: d.product } })}
                  onAddToCart={async (d, e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    try {
                      await addProductToCart({
                        id: d.productId || d.product?._id || d.product?.id || d.id,
                        // Same listing + tab the card's − qty + looks up (section products carry them).
                        listingId: d.listingId || d.product?.listingId,
                        marketplaceTab: d.product?.marketplaceTab || 'mithilakart',
                        name: d.title || d.name,
                        price: d.product?.price ?? d.price,
                        image: d.img,
                      });
                      toast.success(t('common.addedToCart', { name: d.title || d.name }));
                    } catch (err) {
                      if (err?.code !== 'LOGIN_REQUIRED') toast.error(err?.message || t('common.couldNotAddToCart'));
                    }
                  }}
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 5. RESTORED PREVIOUS SECTIONS */}
      {(selectedCategory === 'You Buy' || selectedCategory === 'Home') && (
        <>

          <div className="mb-5 md:mb-8">
            <LazySection height="400px">
              <Suspense fallback={null}>
                <TopSelection items={homeSections.topSelection} />
              </Suspense>
            </LazySection>
          </div>

          <div className="mb-5 md:mb-8">
            <LazySection height="350px">
              <Suspense fallback={null}>
                <BrandsSpotlight items={(homeSections.brandsSpotlight?.length ? homeSections.brandsSpotlight : homeSections.topSelection || []).slice(0, MAX_SECTION_PRODUCTS)} />
              </Suspense>
            </LazySection>
          </div>

          <div className="mb-5 md:mb-8">
            <LazySection height="500px">
              <Suspense fallback={null}>
                <BestQuality items={homeSections.bestQualityGuaranteed?.length ? homeSections.bestQualityGuaranteed : (homeSections.bestQuality?.length ? homeSections.bestQuality : homeSections.topSelection)} />
              </Suspense>
            </LazySection>
          </div>


        </>
      )}

      {selectedCategory !== 'You Buy' && selectedCategory !== 'Home' && (
        <Suspense fallback={<div className="py-16 flex justify-center"><div className="w-7 h-7 border-2 border-[#3E5A44] border-t-transparent rounded-full animate-spin" /></div>}>
          <CategoryProductsSection selectedCategory={selectedCategory} />
        </Suspense>
      )}
      </div>
    </>
  );
};

export default React.memo(Home);
