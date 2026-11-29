import CartQtyControl from '../common/CartQtyControl';
import React, { useEffect, useState, useMemo, useCallback, useRef } from 'react';
import { Heart, Star, ShoppingBag, Tag, X, SlidersHorizontal, Layers, Check } from 'lucide-react';
import ShareButton from '../common/ShareButton';
import useWishlistToggle from '../../hooks/useWishlistToggle';
import { useNavigate, useSearchParams } from 'react-router-dom';
import ScrollRow from './home/ScrollRow';
import { getCategories, getCategoryProducts } from '../../services/catalogApi';
import { findCategoryByName, extractList, mapProductForCard } from '../../utils/mappers';
import { addProductToCart } from '../../utils/cartUtils';
import useTabTheme from '../../../../shared/hooks/useTabTheme';
import { getCurrentMarketplaceTab } from '../../../../shared/utils/marketplaceHelpers';
import { allCategoryProducts } from '../../../../data/categoryData';
import { getImageUrl, handleImageError } from '../../../../shared/utils/imageUtils';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import InfiniteScrollSentinel from '../../../../shared/components/InfiniteScrollSentinel';
import { getFashionFallbackImage } from './home/SubCategoryGrid';
import CategoryLandingBlocks from './landing/CategoryLandingBlocks';

// Fallback images for subcategories when admin hasn't set an image yet
import FashionHero from '../../../../assets/products/product06.jpg';
import ClothesImg from '../../../../assets/products/product15.webp';
import Tshirt from '../../../../assets/products/product05.jpg';
import FlipFlops from '../../../../assets/products/product07.jpg';
import Mascara from '../../../../assets/products/product01.jpg';
import LipstickDeal from '../../../../assets/products/product02.jpg';
import MakeupHero from '../../../../assets/products/product08.jpg';
import PlumShampoo from '../../../../assets/products/product05.jpg';
import SamsungS24 from '../../../../assets/products/product01.jpg';
import AsusLaptop from '../../../../assets/products/product02.jpg';
import { sortLabelToApi } from '../../utils/listQuery';
import EarbudsDeal from '../../../../assets/products/product03.jpg';
import JewelleryImg from '../../../../assets/products/product12.jpg';
import ToysImg from '../../../../assets/products/product14.jpg';

const CornerFlower = () => (
  <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-[10px] h-[10px] md:w-[14px] md:h-[14px] opacity-85 select-none pointer-events-none">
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

const CardBottomDivider = () => (
  <div className="w-full flex items-center justify-center my-0.5 md:my-1 select-none pointer-events-none">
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

const ProductCard = React.memo(({ product, onProductClick, onAddToCart }) => {
  const { t } = useTranslation();
  const { isWishlisted: checkWishlisted, toggle: toggleWishlist } = useWishlistToggle();
  const isWishlisted = checkWishlisted(product);
  const { primaryText } = useTabTheme();

  return (
    <div
      className="flex flex-col cursor-pointer group w-full relative bg-[#FFFDF9] border border-[#EADCC9]/70 rounded-[18px] md:rounded-[24px] p-2 md:p-3 shadow-[0_2px_8px_rgba(61,35,20,0.015)] hover:shadow-[0_6px_18px_rgba(61,35,20,0.04)] hover:border-[#3E5A44]/35 transition-all duration-300 transform select-none justify-between"
      onClick={() => onProductClick(product)}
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
          src={product.image || product.img}
          alt={product.name}
          onError={handleImageError}
          className="w-full h-full object-cover rounded-[11px] md:rounded-[15px] group-hover:scale-[1.04] transition-transform duration-500"
          loading="lazy"
        />

        <ShareButton product={product} size={11} className="absolute top-9 right-1.5 md:top-11 md:right-2 z-10 !w-6 !h-6 md:!w-7 md:!h-7" />
        {/* Wishlist Heart Button */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            toggleWishlist(product);
          }}
          className="absolute top-1.5 right-1.5 md:top-2 md:right-2 w-6 h-6 md:w-7 md:h-7 rounded-full bg-white/90 backdrop-blur-xs shadow-sm flex items-center justify-center text-slate-700 hover:text-red-500 z-10 transition-all duration-200 active:scale-85"
        >
          <Heart 
            size={11} 
            className={`transition-colors ${isWishlisted ? 'fill-red-500 stroke-red-500 text-red-500' : 'stroke-[#3F2A20] fill-none'}`} 
          />
        </button>

        {/* Discount Badge */}
        {product.off && (
          <div className="absolute top-1.5 left-1.5 bg-[#3E5A44] text-white text-[10px] font-black px-1.5 py-0.5 rounded shadow-2xs leading-none z-10">
            {product.off}
          </div>
        )}

        {/* Rating Badge */}
        {product.rating > 0 && (
          <div className="absolute bottom-1 left-1 md:bottom-2 md:left-2 flex items-center gap-0.5 bg-white/95 backdrop-blur-xs px-1 py-0.5 rounded-[4px] shadow-xs border border-[#EADCC9]/30">
            <span className="text-[11px] md:text-[12px] font-black text-slate-800">{product.rating}</span>
            <Star size={10} fill="currentColor" className="text-amber-500 stroke-none" />
          </div>
        )}
      </div>

      {/* Details Section */}
      <div className="pt-2 pb-0.5 px-0.5 relative z-10 flex flex-col justify-between flex-1">
        <div>
          <span className="text-slate-400 text-[11px] font-bold block uppercase tracking-wider">{product.brand || 'Mithilakart'}</span>
          <h3 className="text-[14.5px] md:text-[15.5px] font-black text-[#3F2A20] line-clamp-1 leading-tight mt-0.5">
            {product.name}
          </h3>

          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-[16px] md:text-[17.5px] font-black text-slate-900">₹{product.price}</span>
            {product.oldPrice && (
              <span className="text-[12px] md:text-[13px] text-gray-400 line-through font-semibold">₹{product.oldPrice}</span>
            )}
          </div>
        </div>

        {/* Add to Cart Button */}
        <div className="mt-2.5 flex items-center justify-between gap-1 pt-1 border-t border-[#EADCC9]/40">
          <CartQtyControl
            product={product}
            disabled={Boolean(product.isDemo)}
            disabledLabel={product.isDemo ? 'Sample' : undefined}
            onAdd={(e) => onAddToCart(product, e)}
          />
        </div>

        <CardBottomDivider />
      </div>
    </div>
  );
});

const BATCH_SIZE = 36;

const hasMoreFromMeta = (data, count, limit) => {
  const meta = data?.meta;
  return meta ? Boolean(meta.hasMore ?? (meta.page < meta.totalPages)) : count >= limit;
};

const CategoryProductsSection = ({ selectedCategory, onResetToAll }) => {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const urlSubcategory = searchParams.get('subcategory');
  // Id of the parent the shopper entered a child category through. A category can have
  // several parents, so the child id alone cannot say which path (and breadcrumb) is active.
  const urlParent = searchParams.get('parent');

  const [allProducts, setAllProducts] = useState([]);
  const [adminSubcategories, setAdminSubcategories] = useState([]);
  // Main category the admin-configured landing blocks (banner / promo sections) belong to.
  const [landingCategoryId, setLandingCategoryId] = useState(null);
  const [selectedSubcategory, setSelectedSubcategory] = useState(urlSubcategory || null);
  const [subProducts, setSubProducts] = useState(null);
  const [loading, setLoading] = useState(false);
  const [subLoading, setSubLoading] = useState(false);
  const [activeSort, setActiveSort] = useState('Popularity');
  // Extra child-category / grid filters shown below the Sort bar.
  const [priceBand, setPriceBand] = useState('all'); // 'all' | 'under500' | '500to1500' | 'above1500'
  const [minRating, setMinRating] = useState(0); // 0 | 4
  const [discountOnly, setDiscountOnly] = useState(false);
  const [selectedBrand, setSelectedBrand] = useState('all');
  // Sorting is done by the API so it covers the whole category, not just loaded batches.
  const sortApi = sortLabelToApi(activeSort);
  const [displayCount, setDisplayCount] = useState(BATCH_SIZE);
  const [moreLoading, setMoreLoading] = useState(false);
  const [moreError, setMoreError] = useState(null);
  // Server paging cursors for the two product sources; `gen` invalidates in-flight loads on reset.
  const allPaging = useRef({ catId: null, page: 1, hasMore: false, busy: false, gen: 0 });
  const subPaging = useRef({ catId: null, page: 1, hasMore: false, busy: false, gen: 0 });
  const navigate = useNavigate();

  // Keep selectedSubcategory in sync when URL changes or category changes
  useEffect(() => {
    const currentSub = searchParams.get('subcategory');
    setSelectedSubcategory(currentSub || null);
  }, [selectedCategory, searchParams]);

  // Load category and products from Backend API (Created by Admin & Sellers)
  useEffect(() => {
    if (!selectedCategory) return;

    let cancelled = false;
    allPaging.current = { catId: null, page: 1, hasMore: false, busy: false, gen: allPaging.current.gen + 1 };
    setDisplayCount(BATCH_SIZE);
    setMoreError(null);

    const loadCategoryData = async () => {
      setLoading(true);
      try {
        const tab = getCurrentMarketplaceTab();
        const categories = await getCategories({ marketplaceTab: tab });
        const match = findCategoryByName(categories, selectedCategory);

        if (match) {
          // Dynamic subcategories created by Admin in CategoryManager (preserving full hierarchy)
          const mapSubTree = (list) => {
            if (!Array.isArray(list)) return [];
            return list.map((sub) => {
              const rawImg = sub.imageUrl || sub.iconUrl;
              const img = rawImg && !rawImg.includes('via.placeholder') ? getImageUrl(rawImg) : getFashionFallbackImage(sub.name);
              return {
                id: String(sub.id || sub._id),
                name: sub.name,
                img,
                slug: sub.slug,
                children: mapSubTree(sub.children),
              };
            });
          };

          const dynamicSubs = mapSubTree(match.children);

          if (!cancelled) {
            setAdminSubcategories(dynamicSubs);
            setLandingCategoryId(String(match.id));
          }

          // Fetch products created in Database under this category
          const queryParams = { page: 1, limit: BATCH_SIZE, marketplaceTab: tab, ...(sortApi ? { sort: sortApi } : {}) };
          let apiProducts = [];
          let apiHasMore = false;
          try {
            const data = await getCategoryProducts(match.id, queryParams);
            const rawList = extractList(data);
            apiProducts = rawList.map((p) => mapProductForCard(p));
            apiHasMore = hasMoreFromMeta(data, rawList.length, BATCH_SIZE);
          } catch {
            apiProducts = [];
          }

          if (!cancelled) {
            allPaging.current = { catId: match.id, page: 1, hasMore: apiHasMore, busy: false, gen: allPaging.current.gen };
            if (apiProducts.length > 0) {
              setAllProducts(apiProducts);
            } else {
              const fallback = allCategoryProducts[selectedCategory] || [];
              setAllProducts(fallback.map((p) => ({ ...mapProductForCard(p), isDemo: true })));
            }
          }
        } else {
          if (!cancelled) {
            setAdminSubcategories([]);
            setLandingCategoryId(null);
            const fallback = allCategoryProducts[selectedCategory] || [];
            setAllProducts(fallback.map((p) => ({ ...mapProductForCard(p), isDemo: true })));
          }
        }
      } catch {
        if (!cancelled) {
          const fallback = allCategoryProducts[selectedCategory] || [];
          setAllProducts(fallback.map((p) => ({ ...mapProductForCard(p), isDemo: true })));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadCategoryData();
    return () => {
      cancelled = true;
    };
  }, [selectedCategory, sortApi]);

  // Fallback curated subcategories if Admin hasn't added subcategories to DB for this category yet
  const fallbackSubcategories = useMemo(() => {
    const map = {
      Fashion: [
        { id: 'Sweaters', name: 'Sweaters', offer: 'Min. 70% Off', img: FashionHero },
        { id: 'Jackets', name: 'Jackets', offer: 'Min. 60% Off', img: ClothesImg },
        { id: 'Boots', name: "Men's boots", offer: 'Min. 70% Off', img: FlipFlops },
        { id: 'T-Shirt', name: 'T-Shirts & Tops', offer: 'From ₹249', img: Tshirt },
        { id: 'Blazer', name: 'Blazers', offer: 'Min. 45% Off', img: ClothesImg },
      ],
      Beauty: [
        { id: 'Lipstick', name: 'Lipsticks', offer: 'Min. 50% Off', img: LipstickDeal },
        { id: 'Serum', name: 'Face Serums', offer: 'Min. 38% Off', img: MakeupHero },
        { id: 'Mascara', name: 'Mascaras', offer: 'Under ₹299', img: Mascara },
        { id: 'Shampoo', name: 'Shampoos', offer: 'Min. 33% Off', img: PlumShampoo },
      ],
      Electronics: [
        { id: 'Earbuds', name: 'Earbuds', offer: 'Min. 58% Off', img: EarbudsDeal },
        { id: 'Phone', name: 'Smartphones', offer: 'From ₹54,999', img: SamsungS24 },
        { id: 'Laptop', name: 'Laptops', offer: 'Min. 23% Off', img: AsusLaptop },
      ],
      Jewellery: [
        { id: 'Pendant', name: 'Pendants', offer: 'Min. 18% Off', img: JewelleryImg },
        { id: 'Earrings', name: 'Earrings', offer: 'Min. 40% Off', img: JewelleryImg },
        { id: 'Pearl', name: 'Pearls', offer: 'Min. 50% Off', img: JewelleryImg },
      ],
      Toys: [
        { id: 'Blocks', name: 'Blocks', offer: 'Min. 40% Off', img: ToysImg },
        { id: 'Car', name: 'RC Cars', offer: 'Min. 48% Off', img: ToysImg },
        { id: 'Teddy', name: 'Plush Toys', offer: 'Min. 46% Off', img: ToysImg },
      ]
    };
    return map[selectedCategory] || [];
  }, [selectedCategory]);

  const subcategoriesToDisplay = adminSubcategories.length > 0 ? adminSubcategories : fallbackSubcategories;

  // Resolve Active Parent & Child Subcategories
  const { activeParentSub, activeChildSub } = useMemo(() => {
    if (!selectedSubcategory) return { activeParentSub: null, activeChildSub: null };
    const norm = String(selectedSubcategory).toLowerCase().trim();

    // 1. Direct match with a top-level subcategory (e.g. Men's Wear)
    const directMatch = subcategoriesToDisplay.find(
      (s) => s.id === selectedSubcategory || s.slug?.toLowerCase() === norm || s.name?.toLowerCase() === norm
    );
    if (directMatch) {
      return { activeParentSub: directMatch, activeChildSub: null };
    }

    // 2. Match with a child of one of the subcategories (e.g. Casual Shirts under Men's Wear).
    // Exact id match across all parents wins first, so duplicate names can't resolve to the wrong parent.
    // The path the shopper came through (?parent=) wins, so a child shared by several parents
    // (e.g. Lassi under Dairy and under Beverages) never jumps to the first parent in the list.
    if (urlParent) {
      const viaParent = subcategoriesToDisplay.find((p) => p.id === urlParent);
      const viaChild = viaParent && Array.isArray(viaParent.children) && viaParent.children.find((c) => c.id === selectedSubcategory);
      if (viaChild) return { activeParentSub: viaParent, activeChildSub: viaChild };
    }
    for (const parent of subcategoriesToDisplay) {
      const idMatch = Array.isArray(parent.children) && parent.children.find((c) => c.id === selectedSubcategory);
      if (idMatch) return { activeParentSub: parent, activeChildSub: idMatch };
    }
    for (const parent of subcategoriesToDisplay) {
      if (Array.isArray(parent.children) && parent.children.length > 0) {
        const childMatch = parent.children.find(
          (c) => c.id === selectedSubcategory || c.slug?.toLowerCase() === norm || c.name?.toLowerCase() === norm
        );
        if (childMatch) {
          return { activeParentSub: parent, activeChildSub: childMatch };
        }
      }
    }

    return { activeParentSub: null, activeChildSub: null };
  }, [selectedSubcategory, subcategoriesToDisplay, urlParent]);

  // Active Subcategory Object
  const currentSubcategoryObj = useMemo(() => {
    if (!selectedSubcategory) return null;
    return activeChildSub || activeParentSub || { name: selectedSubcategory, id: selectedSubcategory };
  }, [selectedSubcategory, activeChildSub, activeParentSub]);

  // Real-time backend fetching when a dynamic subcategory from Admin is selected
  useEffect(() => {
    if (!selectedSubcategory) {
      setSubProducts(null);
      return;
    }

    const activeTarget = activeChildSub || activeParentSub || subcategoriesToDisplay.find(
      (s) => s.id === selectedSubcategory || s.name === selectedSubcategory || s.slug === selectedSubcategory
    );

    const subId = activeTarget?.id;
    const isMongoId = subId && /^[0-9a-fA-F]{24}$/.test(subId);

    if (isMongoId) {
      let cancelled = false;
      setSubLoading(true);
      subPaging.current = { catId: subId, page: 1, hasMore: false, busy: false, gen: subPaging.current.gen + 1 };
      setDisplayCount(BATCH_SIZE);
      setMoreError(null);

      const fetchSubProducts = async () => {
        try {
          const tab = getCurrentMarketplaceTab();
          const data = await getCategoryProducts(subId, { page: 1, limit: BATCH_SIZE, marketplaceTab: tab, ...(sortApi ? { sort: sortApi } : {}) });
          const rawList = extractList(data);
          const items = rawList.map((p) => mapProductForCard(p));
          if (!cancelled) {
            subPaging.current.hasMore = hasMoreFromMeta(data, rawList.length, BATCH_SIZE);
            setSubProducts(items);
          }
        } catch {
          if (!cancelled) setSubProducts(null);
        } finally {
          if (!cancelled) setSubLoading(false);
        }
      };

      fetchSubProducts();
      return () => {
        cancelled = true;
      };
    } else {
      subPaging.current = { catId: null, page: 1, hasMore: false, busy: false, gen: subPaging.current.gen + 1 };
      setSubProducts(null);
    }
  }, [selectedSubcategory, activeChildSub, activeParentSub, subcategoriesToDisplay, sortApi]);

  // Keeps the nested child-category strip at the same on-screen position across the
  // re-render + product reload that follows a click (the grid below can shrink/grow).
  const childStripRef = useRef(null);
  const holdChildStripPosition = useCallback(() => {
    const el = childStripRef.current;
    if (!el) return;
    const anchorTop = el.getBoundingClientRect().top;
    const until = performance.now() + 1200;
    let stopped = false;
    const userEvents = ['wheel', 'touchstart', 'keydown'];
    const stop = () => {
      stopped = true;
      userEvents.forEach((ev) => window.removeEventListener(ev, stop));
    };
    // The shopper scrolling on their own always wins over the hold.
    userEvents.forEach((ev) => window.addEventListener(ev, stop, { passive: true }));
    const correct = () => {
      const node = childStripRef.current;
      if (stopped || !node) return stop();
      const drift = node.getBoundingClientRect().top - anchorTop;
      if (Math.abs(drift) > 1) window.scrollBy({ top: drift, left: 0, behavior: 'instant' });
      if (performance.now() < until) requestAnimationFrame(correct);
      else stop();
    };
    requestAnimationFrame(correct);
  }, []);

  // Click handler for top-level subcategory card (e.g. Men's Wear, Women's Wear)
  const handleSubcategoryClick = useCallback((sub, { keepPosition = false } = {}) => {
    const isAlreadySelected =
      selectedSubcategory === sub.id ||
      selectedSubcategory === sub.name ||
      selectedSubcategory === sub.slug ||
      activeParentSub?.id === sub.id ||
      activeParentSub?.name === sub.name ||
      activeParentSub?.slug === sub.slug;

    const nextVal = isAlreadySelected ? null : (sub.slug || sub.name || sub.id);

    setSelectedSubcategory(nextVal);

    // Keep URL parameter synchronized
    setSearchParams((prevParams) => {
      const next = new URLSearchParams(prevParams);
      if (nextVal) {
        next.set('subcategory', nextVal);
      } else {
        next.delete('subcategory');
      }
      next.delete('parent'); // a top-level subcategory has no parent context
      return next;
    }, { replace: true });

    if (keepPosition) {
      holdChildStripPosition();
      return;
    }

    // Smoothly scroll down to products view so user immediately sees results
    setTimeout(() => {
      const el = document.getElementById('category-products-grid');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }, 50);
  }, [selectedSubcategory, activeParentSub, setSearchParams, holdChildStripPosition]);

  // Click handler for nested / child subcategory (e.g. Casual Shirts, Jeans under Men's Wear)
  const handleChildSubcategoryClick = useCallback((child, parent) => {
    // Compare by id only: identically-named children under different parents
    // (e.g. "Kurta Sets" under Men's vs Boys Ethnic) must never be treated as the same node.
    const isAlreadySelected = selectedSubcategory === child.id && (!urlParent || urlParent === parent.id);

    const nextVal = isAlreadySelected ? (parent.id || parent.slug || parent.name) : (child.id || child.slug || child.name);

    setSelectedSubcategory(nextVal);

    setSearchParams((prevParams) => {
      const next = new URLSearchParams(prevParams);
      next.set('subcategory', nextVal);
      // Remember the path used to reach this child; cleared when going back up to the parent.
      if (isAlreadySelected) next.delete('parent');
      else next.set('parent', parent.id);
      return next;
    }, { replace: true });

    // Stay exactly where the shopper is: no auto-scroll to the grid, and hold the strip
    // steady while the product list below reloads.
    holdChildStripPosition();
  }, [selectedSubcategory, urlParent, setSearchParams, holdChildStripPosition]);

  const handleClearSubcategory = useCallback(() => {
    setSelectedSubcategory(null);
    setSearchParams((prevParams) => {
      const next = new URLSearchParams(prevParams);
      next.delete('subcategory');
      next.delete('parent');
      return next;
    }, { replace: true });
  }, [setSearchParams]);

  // Filtered & Sorted Products when Subcategory or Sort is active
  const filteredAndSortedProducts = useMemo(() => {
    // If dedicated backend products were returned for this subcategory, use them
    let list = (subProducts !== null && subProducts.length > 0)
      ? [...subProducts]
      : [...allProducts];

    // Otherwise, filter in-memory products against selected subcategory
    if (selectedSubcategory && (subProducts === null || subProducts.length === 0)) {
      const activeTarget = activeChildSub || activeParentSub || subcategoriesToDisplay.find(
        (s) => s.id === selectedSubcategory || s.name === selectedSubcategory || s.slug === selectedSubcategory
      );
      const subName = (activeTarget?.name || selectedSubcategory || '').toLowerCase().trim();
      const subSlug = (activeTarget?.slug || '').toLowerCase().trim();
      const subId = String(activeTarget?.id || selectedSubcategory).toLowerCase().trim();

      // Normalize search keywords (including singular and plural variants)
      const rawKeywords = [
        subName,
        subSlug,
        ...subName.split(/[\s,&/()\-]+/).filter((w) => w.length > 1)
      ].filter(Boolean);

      const keywords = Array.from(new Set([
        ...rawKeywords,
        ...rawKeywords.map((k) => k.replace(/s$/, '')),
        ...rawKeywords.map((k) => k.replace(/es$/, ''))
      ])).filter((k) => k.length > 1);

      const matched = list.filter((p) => {
        // Direct category / subcategory ID match
        const pCatId = typeof p.categoryId === 'object' && p.categoryId !== null
          ? String(p.categoryId._id || p.categoryId.id || '').toLowerCase()
          : String(p.categoryId || '').toLowerCase();
        const pSubCatId = typeof p.subcategoryId === 'object' && p.subcategoryId !== null
          ? String(p.subcategoryId._id || p.subcategoryId.id || '').toLowerCase()
          : String(p.subcategoryId || '').toLowerCase();

        if (subId && (pCatId === subId || pSubCatId === subId)) return true;

        // Name, category, tag, brand, or description match
        const pName = (p.name || p.title || '').toLowerCase();
        const pCat = (p.category || '').toLowerCase();
        const pDesc = (p.description || p.shortDescription || '').toLowerCase();
        const pBrand = (p.brand || '').toLowerCase();
        const pTags = Array.isArray(p.tags) ? p.tags.map((t) => String(t).toLowerCase()) : [];

        return keywords.some((kw) => {
          if (!kw) return false;
          return (
            pName.includes(kw) ||
            pCat.includes(kw) ||
            pDesc.includes(kw) ||
            pBrand.includes(kw) ||
            pTags.some((t) => t.includes(kw))
          );
        });
      });

      list = matched;
    }

    if (priceBand !== 'all') {
      list = list.filter((p) => {
        const price = Number(String(p.price ?? '').replace(/[^0-9.]/g, '')) || 0;
        if (priceBand === 'under500') return price < 500;
        if (priceBand === '500to1500') return price >= 500 && price <= 1500;
        if (priceBand === 'above1500') return price > 1500;
        return true;
      });
    }
    if (minRating > 0) {
      list = list.filter((p) => (Number(p.rating) || 0) >= minRating);
    }
    if (discountOnly) {
      list = list.filter((p) => {
        const price = Number(String(p.price ?? '').replace(/[^0-9.]/g, '')) || 0;
        const oldPrice = Number(String(p.oldPrice ?? p.mrp ?? '').replace(/[^0-9.]/g, '')) || 0;
        return Boolean(p.discount) || (oldPrice > price && price > 0);
      });
    }
    if (selectedBrand !== 'all') {
      list = list.filter((p) => String(p.brand || '').trim().toLowerCase() === selectedBrand.toLowerCase());
    }

    // Order comes from the API (sortApi).
    return list;
  }, [allProducts, subProducts, selectedSubcategory, subcategoriesToDisplay, priceBand, minRating, discountOnly, selectedBrand]);

  const availableBrands = useMemo(() => {
    const base = (subProducts !== null && subProducts.length > 0) ? subProducts : allProducts;
    const seen = new Set();
    base.forEach((p) => {
      const b = String(p?.brand || '').trim();
      if (b && b.toLowerCase() !== 'mithilakart') seen.add(b);
    });
    return Array.from(seen).slice(0, 8);
  }, [allProducts, subProducts]);

  useEffect(() => {
    setPriceBand('all');
    setMinRating(0);
    setDiscountOnly(false);
    setSelectedBrand('all');
  }, [selectedCategory, selectedSubcategory]);

  const displayedProducts = useMemo(
    () => filteredAndSortedProducts.slice(0, displayCount),
    [filteredAndSortedProducts, displayCount]
  );

  // Scroll-driven loading: reveal more already-fetched products, and pull the next
  // server batch once the fetched list is nearly exhausted.
  const usingSubSource = subProducts !== null && subProducts.length > 0;
  const activePaging = usingSubSource ? subPaging : allPaging;
  const serverHasMore = Boolean(activePaging.current.hasMore) && !(selectedSubcategory && !usingSubSource);
  const hasMoreToShow = displayCount < filteredAndSortedProducts.length || serverHasMore;

  const handleLoadMore = useCallback(async () => {
    setDisplayCount((prev) => prev + BATCH_SIZE);
    const paging = activePaging.current;
    const remaining = filteredAndSortedProducts.length - displayCount;
    if (!paging.hasMore || paging.busy || !paging.catId || remaining > BATCH_SIZE) return;
    paging.busy = true;
    const gen = paging.gen;
    const setter = usingSubSource ? setSubProducts : setAllProducts;
    setMoreLoading(true);
    setMoreError(null);
    try {
      const nextPage = paging.page + 1;
      const data = await getCategoryProducts(paging.catId, {
        page: nextPage,
        limit: BATCH_SIZE,
        marketplaceTab: getCurrentMarketplaceTab(),
        ...(sortApi ? { sort: sortApi } : {}),
      });
      if (gen !== paging.gen) return; // category/subcategory changed meanwhile
      const rawList = extractList(data);
      paging.page = nextPage;
      paging.hasMore = hasMoreFromMeta(data, rawList.length, BATCH_SIZE);
      const incoming = rawList.map((p) => mapProductForCard(p));
      setter((prev) => {
        const seen = new Set((prev || []).map((x) => x.id));
        return (prev || []).concat(incoming.filter((x) => !seen.has(x.id)));
      });
    } catch (err) {
      if (gen === paging.gen) setMoreError(err?.message || t('common.failedLoadMore'));
    } finally {
      if (gen === paging.gen) {
        paging.busy = false;
        setMoreLoading(false);
      }
    }
  }, [activePaging, filteredAndSortedProducts.length, displayCount, usingSubSource, sortApi]);

  const handleAddToCart = useCallback(async (product, e) => {
    e.stopPropagation();
    // Placeholder products (shown only when the category has no real products yet) are not in the
    // database, so the cart can never accept them.
    if (product.isDemo) {
      toast.error('This is a sample product. Add real products to this category in Admin to enable ordering.');
      return;
    }
    try {
      await addProductToCart({
        id: product.productId || product.product?._id || product.product?.id || product.id,
        productId: product.productId || product.product?._id || product.product?.id || product.id,
        listingId: product.listingId,
        variantId: product.variantId,
        marketplaceTab: product.marketplaceTab || getCurrentMarketplaceTab(),
        name: product.name,
        price: product.price,
        image: product.image || product.img,
      });
      toast.success(t('common.addedToCart', { name: product.name }));
    } catch (err) {
      if (err?.code !== 'LOGIN_REQUIRED') toast.error(err?.message || t('common.couldNotAddToCart'));
    }
  }, []);

  const handleProductClick = useCallback((product) => {
    navigate('/product-detail', {
      state: {
        product: {
          ...product,
          off: product.discount || product.off,
          label: 'Special deal',
          brand: product.brand || 'Mithilakart Seller',
          reviews: '1,200',
          delivery: 'Tomorrow'
        }
      }
    });
  }, [navigate]);

  // Same product card + handlers as the main grid, for the admin promo sections.
  const renderLandingProduct = useCallback((item) => {
    const product = mapProductForCard(item);
    return (
      <ProductCard
        key={product.listingId || product.id}
        product={product}
        onProductClick={handleProductClick}
        onAddToCart={handleAddToCart}
      />
    );
  }, [handleProductClick, handleAddToCart]);

  if (!selectedCategory) return null;

  return (
    <div id="category-products-section" className="py-2 px-3 w-full max-w-[1600px] mx-auto transition-all duration-300">
      
      {/* ── Active Category Control Bar ── */}
      <div className="flex items-center justify-between mb-4 bg-white border border-[#EADCC9]/70 rounded-2xl p-2.5 shadow-xs">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-[#FFF8EE] border border-[#3E5A44]/30 flex items-center justify-center text-[#3E5A44]">
            <Tag size={16} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-[15.5px] font-black text-[#3F2A20] leading-tight">
                {selectedCategory}
              </h2>
              <span className="text-[9.5px] font-bold bg-[#3E5A44]/10 text-[#3E5A44] px-2 py-0.5 rounded-full">
                {filteredAndSortedProducts.length} items
              </span>
            </div>
            <p className="text-[10px] text-slate-500 font-semibold">
              {`${allProducts.length} products on ${getCurrentMarketplaceTab() === 'mithilak' ? 'Mithilak' : 'Mithilakart'}`}
            </p>
          </div>
        </div>

        {onResetToAll && (
          <button
            onClick={onResetToAll}
            className="flex items-center gap-1 text-[11px] font-bold text-[#3E5A44] hover:text-[#2d4232] bg-[#FFF8EE] border border-[#3E5A44]/30 px-3 py-1.5 rounded-xl transition-all active:scale-95 cursor-pointer shadow-xs"
          >
            <X size={13} />
            <span>{t('common.showAll')}</span>
          </button>
        )}
      </div>

      {/* ── Admin landing blocks above the subcategory row (banner etc.); hidden once a subcategory is chosen ── */}
      {!selectedSubcategory && landingCategoryId && (
        <CategoryLandingBlocks
          categoryId={landingCategoryId}
          tab={getCurrentMarketplaceTab()}
          part="before"
          onNavigate={navigate}
          renderProduct={renderLandingProduct}
        />
      )}

      {/* ── SECTION 1: Subcategories Horizontal Row (100% Dynamic & Clickable) ── */}
      {subcategoriesToDisplay.length > 0 && (
        <div className="mb-6">
          <div className="flex items-center justify-between gap-3 mb-3 px-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
              <h3 className="text-[15px] font-black text-[#3F2A20] tracking-tight leading-snug">
                {t('common.subcategoriesOf', { name: selectedCategory })}
              </h3>
              <span className="text-[10.5px] font-semibold text-slate-500 bg-[#EADCC9]/40 px-2 py-0.5 rounded-md whitespace-nowrap">
                {t('common.clickToFilter')}
              </span>
            </div>
            {selectedSubcategory && (
              <button
                type="button"
                onClick={handleClearSubcategory}
                className="flex-shrink-0 whitespace-nowrap text-[11px] font-bold text-[#3E5A44] hover:underline flex items-center gap-1 cursor-pointer bg-[#FFF8EE] px-3 py-1.5 rounded-full border border-[#3E5A44]/25 shadow-2xs active:scale-95 transition-transform"
              >
                <X size={12} /> {t('x.clearFilter')}
              </button>
            )}
          </div>

          <ScrollRow className="flex items-stretch gap-3 pb-2 pt-1 -mx-1 px-1">
            {/* "All" Subcategory Pill Card */}
            <button
              type="button"
              onClick={handleClearSubcategory}
              className={`flex-shrink-0 w-[115px] sm:w-[130px] rounded-[18px] p-2.5 flex flex-col items-center justify-center cursor-pointer transition-all active:scale-95 border ${
                !selectedSubcategory
                  ? 'bg-gradient-to-b from-[#F1F8EC] to-[#E3F0DC] text-[#2F4A35] border-2 border-[#5E8A62] shadow-[0_6px_16px_-8px_rgba(62,90,68,0.45)]'
                  : 'bg-white text-[#3F2A20] border-[#EADCC9] hover:bg-[#FFF8EE]'
              }`}
            >
              <div className={`w-9 h-9 rounded-full flex items-center justify-center mb-1.5 ${
                !selectedSubcategory ? 'bg-[#5E8A62] text-white' : 'bg-[#FFF8EE] text-[#3E5A44]'
              }`}>
                <Layers size={17} />
              </div>
              <span className="text-[12px] md:text-[13px] font-black leading-tight text-center">{t('common.allItems')}</span>
              <span className={`text-[10.5px] mt-0.5 ${!selectedSubcategory ? 'text-[#5E8A62] font-bold' : 'text-slate-400'}`}>
                {allProducts.length} items
              </span>
            </button>

            {/* Subcategories (Clickable to Filter in-place) */}
            {subcategoriesToDisplay.map((sub) => {
              // Identity is the category id (slug for legacy links) - never the display name, which repeats across parents.
              const isSelected =
                selectedSubcategory === sub.id ||
                (sub.slug && selectedSubcategory === sub.slug) ||
                activeParentSub?.id === sub.id;

              return (
                <button
                  key={sub.id}
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    handleSubcategoryClick(sub);
                  }}
                  className={`flex-shrink-0 w-[125px] sm:w-[140px] md:w-[155px] cursor-pointer transition-all duration-200 active:scale-95 rounded-[18px] p-2.5 flex flex-col justify-between text-left ${
                    isSelected
                      ? 'bg-gradient-to-b from-[#F1F8EC] to-[#E3F0DC] text-[#2F4A35] border-2 border-[#5E8A62] shadow-[0_6px_16px_-8px_rgba(62,90,68,0.45)] -translate-y-0.5'
                      : 'bg-[#FFF8EE] text-[#3F2A20] border border-[#EADCC9] hover:border-[#3E5A44]/60 hover:shadow-xs'
                  }`}
                >
                  <div className="w-full aspect-square bg-white rounded-[14px] border border-[#EADCC9]/70 overflow-hidden p-1 flex items-center justify-center relative shadow-xs">
                    <img
                      src={sub.img || FashionHero}
                      alt={sub.name}
                      onError={handleImageError}
                      className="w-full h-full object-cover rounded-[10px] group-hover:scale-105 transition-transform duration-500" loading="lazy" decoding="async" />
                    {isSelected && (
                      <div className="absolute top-1.5 right-1.5 bg-[#5E8A62] text-white w-5 h-5 rounded-full flex items-center justify-center shadow-sm ring-2 ring-white">
                        <Check size={12} strokeWidth={3} />
                      </div>
                    )}
                  </div>
                  <div className="mt-2 text-center w-full">
                    <h4 className={`text-[12px] md:text-[13px] font-black leading-tight truncate px-0.5 ${isSelected ? 'text-[#2F4A35]' : 'text-[#3F2A20]'}`}>
                      {sub.name}
                    </h4>
                    {sub.offer ? (
                      <span className="text-[11px] font-extrabold block mt-0.5 text-[#E26D22]">
                        {sub.offer}
                      </span>
                    ) : (
                      <span className={`text-[10.5px] block mt-0.5 ${isSelected ? 'text-[#5E8A62] font-bold' : 'text-slate-500 font-semibold'}`}>
                        {isSelected ? t('common.selected') : t('common.filterByThis')}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </ScrollRow>
        </div>
      )}

      {/* ── SECTION 1B: Secondary / Nested Subcategories Strip (e.g. Men's Wear -> Casual Shirts, Jeans, Denim, Festive, etc.) ── */}
      {activeParentSub && Array.isArray(activeParentSub.children) && activeParentSub.children.length > 0 && (
        <div ref={childStripRef} className="mb-6 bg-[#FAF9F5] border border-[#EADCC9]/80 rounded-2xl p-3 shadow-xs">
          <div className="flex items-start justify-between gap-2 mb-2.5 px-0.5">
            <div className="flex items-start gap-2 min-w-0">
              <span className="w-2 h-2 mt-[5px] rounded-full bg-[#3E5A44] flex-shrink-0" />
              <div className="min-w-0">
                <h4 className="text-[13px] font-black text-[#3F2A20] truncate">
                  {activeParentSub.name} Collections{' '}
                  <span className="text-[#3E5A44]">({activeParentSub.children.length})</span>
                </h4>
                <nav aria-label="Category path" data-testid="category-breadcrumb" className="text-[11px] font-semibold text-slate-400 truncate">
                  {[selectedCategory, activeParentSub.name, activeChildSub?.name].filter(Boolean).join(' / ')}
                </nav>
              </div>
            </div>
            {activeChildSub && (
              <button
                type="button"
                onClick={() => handleSubcategoryClick(activeParentSub, { keepPosition: true })}
                className="text-[10.5px] font-bold text-[#3E5A44] hover:underline flex items-center gap-1 cursor-pointer"
              >
                <X size={11} /> {t('common.viewAll')} {activeParentSub.name}
              </button>
            )}
          </div>

          <ScrollRow className="flex items-stretch gap-2.5 sm:gap-3 pb-2 pt-1 -mx-0.5 px-0.5 snap-x">
            {/* "All [Parent]" tile */}
            <button
              type="button"
              onClick={() => handleSubcategoryClick(activeParentSub, { keepPosition: true })}
              aria-pressed={!activeChildSub}
              className={`group snap-start flex-shrink-0 w-[84px] sm:w-[96px] md:w-[104px] flex flex-col items-center rounded-2xl p-2 pb-2.5 cursor-pointer transition-all duration-200 active:scale-95 border ${
                !activeChildSub
                  ? 'bg-gradient-to-b from-[#F1F8EC] to-[#E3F0DC] border-[#5E8A62] ring-1 ring-[#5E8A62] shadow-[0_6px_16px_-8px_rgba(62,90,68,0.45)]'
                  : 'bg-white border-[#EFE6DA] shadow-[0_2px_10px_-4px_rgba(63,42,32,0.12)] hover:-translate-y-0.5 hover:shadow-[0_8px_18px_-8px_rgba(63,42,32,0.25)]'
              }`}
            >
              <div
                className={`w-full aspect-square rounded-xl flex items-center justify-center transition-colors ${
                  !activeChildSub ? 'bg-white' : 'bg-gradient-to-br from-[#EEF4EC] to-[#FFF6E9]'
                }`}
              >
                <Layers
                  size={30}
                  strokeWidth={2.2}
                  className="transition-transform duration-200 group-hover:scale-110 text-[#3E5A44]"
                />
              </div>
              <span
                className={`mt-1.5 w-full text-center text-[11.5px] sm:text-[12.5px] font-extrabold leading-tight line-clamp-2 min-h-[2.4em] flex items-center justify-center ${
                  !activeChildSub ? 'text-[#2F4A35]' : 'text-[#3F2A20]'
                }`}
              >
                All {activeParentSub.name}
              </span>
            </button>

            {/* Child subcategories: Casual Shirts, Jeans, Denim Wear, Festive Wear, Workwear, Sleepwear, etc. */}
            {activeParentSub.children.map((child) => {
              const isChildSelected =
                activeChildSub?.id === child.id ||
                selectedSubcategory === child.id ||
                (child.slug && selectedSubcategory === child.slug);

              const fallbackImg = getFashionFallbackImage(child.name);

              return (
                <button
                  key={child.id}
                  type="button"
                  onClick={() => handleChildSubcategoryClick(child, activeParentSub)}
                  aria-pressed={!!isChildSelected}
                  className={`group relative snap-start flex-shrink-0 w-[84px] sm:w-[96px] md:w-[104px] flex flex-col items-center rounded-2xl p-2 pb-2.5 cursor-pointer transition-all duration-200 active:scale-95 border ${
                    isChildSelected
                      ? 'bg-gradient-to-b from-[#F1F8EC] to-[#E3F0DC] border-[#5E8A62] ring-1 ring-[#5E8A62] shadow-[0_6px_16px_-8px_rgba(62,90,68,0.45)]'
                      : 'bg-white border-[#EFE6DA] shadow-[0_2px_10px_-4px_rgba(63,42,32,0.12)] hover:-translate-y-0.5 hover:shadow-[0_8px_18px_-8px_rgba(63,42,32,0.25)]'
                  }`}
                >
                  {isChildSelected && (
                    <span className="absolute top-1 right-1 z-10 w-[18px] h-[18px] rounded-full bg-[#5E8A62] text-white ring-2 ring-white flex items-center justify-center shadow-sm">
                      <Check size={11} strokeWidth={3.5} />
                    </span>
                  )}
                  <div className="w-full aspect-square rounded-xl overflow-hidden bg-[#FAF6EF]">
                    <img
                      src={child.img || fallbackImg}
                      alt={child.name}
                      onError={handleImageError}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-110"
                      loading="lazy"
                      decoding="async"
                    />
                  </div>
                  <span
                    className={`mt-1.5 w-full text-center text-[11.5px] sm:text-[12.5px] font-bold leading-tight line-clamp-2 min-h-[2.4em] flex items-center justify-center ${
                      isChildSelected ? 'text-[#2F4A35] font-extrabold' : 'text-[#3F2A20]'
                    }`}
                  >
                    {child.name}
                  </span>
                </button>
              );
            })}
          </ScrollRow>
        </div>
      )}

      {/* ── Admin landing blocks below the subcategory row (promo sections) ── */}
      {!selectedSubcategory && landingCategoryId && (
        <CategoryLandingBlocks
          categoryId={landingCategoryId}
          tab={getCurrentMarketplaceTab()}
          part="after"
          onNavigate={navigate}
          renderProduct={renderLandingProduct}
        />
      )}

      {/* ── SECTION 2: Dynamic Products Grid & Real-time Sorting ── */}
      <div id="category-products-grid" className="mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-1 pt-2 border-t border-[#EADCC9]/50">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-[18.5px] font-black text-[#3F2A20] tracking-tight">
              {currentSubcategoryObj
                ? `${currentSubcategoryObj.name}`
                : t('common.allProductsOf', { name: selectedCategory })}
            </h3>
            {currentSubcategoryObj && (
              <div className="flex items-center gap-1 bg-[#FFF8EE] border border-[#3E5A44]/30 text-[#3E5A44] px-2 py-0.5 rounded-full text-[12px] font-bold">
                <span>{t('common.filterActive')}</span>
                <button
                  type="button"
                  onClick={handleClearSubcategory}
                  className="hover:text-red-500 cursor-pointer ml-0.5"
                  title={t('common.removeFilter')}
                >
                  <X size={11} strokeWidth={2.5} />
                </button>
              </div>
            )}
          </div>
          <p className="text-[13px] text-slate-500 font-semibold mt-0.5">
            {t('common.showingOf', { shown: displayedProducts.length, total: filteredAndSortedProducts.length })}
          </p>
        </div>

        {/* Sort Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          <span className="text-[13px] font-bold text-slate-500 flex items-center gap-0.5 flex-shrink-0">
            <SlidersHorizontal size={14} /> {t('common.sort')}:
          </span>
          {['Popularity', 'Price: Low to High', 'Price: High to Low', 'Customer Rating'].map((sortKey) => (
            <button
              key={sortKey}
              onClick={() => setActiveSort(sortKey)}
              className={`text-[12.5px] font-bold px-3 py-1.5 rounded-full flex-shrink-0 transition-colors cursor-pointer ${
                activeSort === sortKey
                  ? 'bg-[#3E5A44] text-white shadow-xs'
                  : 'bg-white border border-[#EADCC9] text-slate-700 hover:bg-slate-50'
              }`}
            >
              {t('sortOptions.' + ({ 'Popularity': 'popularity', 'Price: Low to High': 'priceLow', 'Price: High to Low': 'priceHigh', 'Customer Rating': 'rating' }[sortKey]), { defaultValue: sortKey })}
            </button>
          ))}
        </div>
      </div>

      {/* Extra Child Category Filters Row */}
      <div className="mb-3 px-1 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
        <span className="text-[12px] font-bold text-slate-500 flex-shrink-0 mr-0.5">Filters:</span>
        {[
          { key: 'under500', label: 'Under ₹500' },
          { key: '500to1500', label: '₹500 – ₹1,500' },
          { key: 'above1500', label: 'Above ₹1,500' },
        ].map((opt) => (
          <button
            key={opt.key}
            type="button"
            onClick={() => setPriceBand((prev) => (prev === opt.key ? 'all' : opt.key))}
            className={`text-[12px] font-bold px-3 py-1 rounded-full flex-shrink-0 transition-colors cursor-pointer ${
              priceBand === opt.key
                ? 'bg-[#3E5A44] text-white shadow-xs'
                : 'bg-white border border-[#EADCC9] text-slate-700 hover:bg-slate-50'
            }`}
          >
            {opt.label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setMinRating((prev) => (prev === 4 ? 0 : 4))}
          className={`text-[12px] font-bold px-3 py-1 rounded-full flex-shrink-0 transition-colors cursor-pointer ${
            minRating === 4
              ? 'bg-[#3E5A44] text-white shadow-xs'
              : 'bg-white border border-[#EADCC9] text-slate-700 hover:bg-slate-50'
          }`}
        >
          4★ &amp; Above
        </button>
        <button
          type="button"
          onClick={() => setDiscountOnly((prev) => !prev)}
          className={`text-[12px] font-bold px-3 py-1 rounded-full flex-shrink-0 transition-colors cursor-pointer ${
            discountOnly
              ? 'bg-[#3E5A44] text-white shadow-xs'
              : 'bg-white border border-[#EADCC9] text-slate-700 hover:bg-slate-50'
          }`}
        >
          Discounted
        </button>
        {availableBrands.map((brand) => (
          <button
            key={brand}
            type="button"
            onClick={() => setSelectedBrand((prev) => (prev === brand ? 'all' : brand))}
            className={`text-[12px] font-bold px-3 py-1 rounded-full flex-shrink-0 transition-colors cursor-pointer ${
              selectedBrand === brand
                ? 'bg-[#3E5A44] text-white shadow-xs'
                : 'bg-white border border-[#EADCC9] text-slate-700 hover:bg-slate-50'
            }`}
          >
            {brand}
          </button>
        ))}
        {(priceBand !== 'all' || minRating > 0 || discountOnly || selectedBrand !== 'all') && (
          <button
            type="button"
            onClick={() => { setPriceBand('all'); setMinRating(0); setDiscountOnly(false); setSelectedBrand('all'); }}
            className="text-[12px] font-bold px-2.5 py-1 rounded-full text-red-600 bg-red-50 border border-red-200 flex-shrink-0 cursor-pointer"
          >
            Clear
          </button>
        )}
      </div>

      {/* Sample preview notice when Admin hasn't added real products yet */}
      {!(loading || subLoading) && displayedProducts.length > 0 && displayedProducts.every((p) => p.isDemo) && (
        <div className="mb-3 px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-[12px] font-semibold">
          Sample preview products — add real products to this category in Admin to enable ordering.
        </div>
      )}

      {/* Product Grid */}
      {(loading || subLoading) ? (
        <div className="py-12 flex flex-col items-center justify-center gap-2">
          <div className="w-8 h-8 rounded-full border-2 border-[#3E5A44] border-t-transparent animate-spin" />
          <span className="text-xs font-bold text-slate-500">
            {subLoading
              ? t('common.filtering', { name: currentSubcategoryObj?.name || t('common.subcategory') })
              : t('common.loadingProductsOf', { name: selectedCategory })}
          </span>
        </div>
      ) : displayedProducts.length === 0 ? (
        <div className="py-10 px-4 text-center bg-white rounded-2xl border border-[#EADCC9]/70 shadow-xs max-w-md mx-auto my-4">
          <div className="w-12 h-12 rounded-full bg-[#FFF8EE] border border-[#3E5A44]/30 flex items-center justify-center mx-auto mb-2.5 text-[#3E5A44]">
            <Layers size={22} />
          </div>
          <h4 className="text-[14px] font-black text-[#3F2A20]">
            {t('common.noProductsIn', { name: currentSubcategoryObj?.name || selectedSubcategory })}
          </h4>
          <p className="text-[11px] text-slate-500 mt-1 max-w-xs mx-auto">
            {t('common.noProductsHint', { name: selectedCategory })}
          </p>
          <button
            type="button"
            onClick={handleClearSubcategory}
            className="mt-3.5 px-4 py-1.5 bg-[#3E5A44] hover:bg-[#2e4433] text-white text-[11px] font-bold rounded-xl shadow-xs transition-all active:scale-95 cursor-pointer"
          >
            {t('common.viewAllOf', { name: selectedCategory, count: allProducts.length })}
          </button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 md:gap-4">
            {displayedProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                onProductClick={handleProductClick}
                onAddToCart={handleAddToCart}
              />
            ))}
          </div>

          {/* Infinite scroll: next batch loads automatically near the end of the list */}
          <InfiniteScrollSentinel
            onVisible={handleLoadMore}
            disabled={!hasMoreToShow || moreLoading || Boolean(moreError)}
            loadingMore={moreLoading}
            error={moreError}
            onRetry={handleLoadMore}
            watch={`${displayCount}:${filteredAndSortedProducts.length}`}
          />
        </>
      )}
    </div>
  );
};

export default React.memo(CategoryProductsSection);
