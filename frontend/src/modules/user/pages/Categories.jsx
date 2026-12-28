import React, { useEffect, useState, useMemo } from 'react';
import { Search, ArrowLeft } from 'lucide-react';
import { useNavigate, useLocation, useNavigationType } from 'react-router-dom';
import CategoryCard from '../components/vendor/CategoryCard';
import CategoryProductsPanel from '../components/vendor/CategoryProductsPanel';
import useVendorStore from '../../../store/useVendorStore';
import { getCategories, getCategoryProducts } from '../services/catalogApi';
import { mapCategorySections, extractList } from '../utils/mappers';
import { DEFAULT_PRODUCT_IMAGE, handleImageError } from '../../../shared/utils/imageUtils';
import { useTranslation } from 'react-i18next';
import { tName } from '../../../shared/utils/translateName';
import { useLanguage } from '../../../shared/context/LanguageContext';
import { getStoredHeaderTabs } from '../../../config/userAppTabs';
import { SIDEBAR_ACTIVE_SHADOW } from '../utils/sidebarActiveShadow';
import { HeaderSearchBar, HeaderSearchResults } from '../components/common/HeaderSearch';
import useHeaderSearch from '../hooks/useHeaderSearch';

// Import Assets (aligned with categories)
import SamsungS24 from '../../../assets/products/product01.jpg';
import EarbudsDeal from '../../../assets/products/product02.jpg';
import LorealShampoo from '../../../assets/products/product03.jpg';
import LipGloss from '../../../assets/products/product05.jpg';
import JewelleryImg from '../../../assets/products/product06.jpg';
import FashionHero from '../../../assets/products/product07.jpg';
import ElectronicsHero from '../../../assets/products/product08.jpg';
import MakeupHero from '../../../assets/products/product09.jpg';
import FashionTabProduct from '../../../assets/products/product10.jpg';
import BeautyTab from '../../../assets/products/product12.jpg';
import ToysTab from '../../../assets/products/product13.jpg';
import StationeryTab from '../../../assets/products/product14.jpg';
import prod4 from '../../../assets/products/product04.jpg';
import ClothesImg from '../../../assets/products/product15.webp';

// Isolated Mithila Assets
import MithilaFestival from '../../../assets/mithila/product01.png';
import MithilaParidhan from '../../../assets/mithila/product02.png';
import MithilaCuisines from '../../../assets/mithila/product03.png';
import MithilaBangles from '../../../assets/mithila/product04.png';
import MithilaDecor from '../../../assets/mithila/product05.png';
import MithilaPooja from '../../../assets/mithila/product06.png';
import MithilaBooks from '../../../assets/mithila/product07.png';
import MithilaAchaar from '../../../assets/mithila/product08.png';

// Import premium category illustrations to repeat on this page
import beautyCareImg from '../../../assets/categories/beauty_red_blossom.png';
import giftsHampersImg from '../../../assets/categories/gifts_green_package.png';
import smartGadgetsImg from '../../../assets/categories/smart_gadgets.png';
import artJewelleryImg from '../../../assets/categories/art_jewellery.png';
import toysGamesImg from '../../../assets/categories/toys_games.png';
import officeBooksImg from '../../../assets/products/product14.jpg';
import trendyFashionImg from '../../../assets/products/product10.jpg';
import electricalsImg from '../../../assets/products/product08.jpg';
import PageBanners from '../components/vendor/landing/PageBanners';

const SECTIONS = [
  {
    title: 'Beauty & Grooming',
    items: [
      { name: 'Cosmetics', img: beautyCareImg, path: '/category-products?category=Beauty' },
      { name: 'Skin Care', img: beautyCareImg, path: '/category-products?category=Beauty' },
      { name: 'Hair Care', img: beautyCareImg, path: '/category-products?category=Beauty' },
      { name: 'Fragrances', img: beautyCareImg, path: '/category-products?category=Beauty' },
    ]
  },
  {
    title: 'Fashion & Jewellery',
    items: [
      { name: 'Ethnic Wear', img: trendyFashionImg, path: '/category-products?category=Fashion' },
      { name: 'Modern Wear', img: trendyFashionImg, path: '/category-products?category=Fashion' },
      { name: 'Art. Jewellery', img: artJewelleryImg, path: '/category-products?category=Jewellery' },
      { name: 'Bags & Wallets', img: trendyFashionImg, path: '/category-products?category=Fashion' },
    ]
  },
  {
    title: 'Kids & Play',
    items: [
      { name: 'Soft Toys', img: toysGamesImg, path: '/toys' },
      { name: 'Board Games', img: toysGamesImg, path: '/toys' },
      { name: 'Learning', img: toysGamesImg, path: '/toys' },
      { name: 'Kids Wear', img: toysGamesImg, path: '/toys' },
    ]
  },
  {
    title: 'Home & Stationery',
    items: [
      { name: 'Notebooks', img: officeBooksImg, path: '/category-products?category=Stationery' },
      { name: 'Art & Craft', img: officeBooksImg, path: '/category-products?category=Stationery' },
      { name: 'Office Supply', img: officeBooksImg, path: '/category-products?category=Stationery' },
      { name: 'Gifts', img: giftsHampersImg, path: '/category-products?category=Gifting' },
    ]
  },
  {
    title: 'Electronics & Gadgets',
    items: [
      { name: 'Smart Phones', img: smartGadgetsImg, path: '/category-products?category=Electronics' },
      { name: 'Earbuds', img: smartGadgetsImg, path: '/category-products?category=Electronics' },
      { name: 'Appliances', img: electricalsImg, path: '/category-products?category=Electronics' },
      { name: 'Smart Watches', img: smartGadgetsImg, path: '/category-products?category=Electronics' },
    ]
  }
];

const QUICK_SHOP_CATEGORIES = [
  {
    title: 'Grocery',
    items: [
      { name: 'Fruits & Vegetables', img: 'https://images.unsplash.com/photo-1619546813926-a78fa6372cd2?w=150&auto=format&fit=crop&q=60' },
      { name: 'Atta, Rice & Dal', img: 'https://images.unsplash.com/photo-1586201375761-83865001e31c?w=150&auto=format&fit=crop&q=60' },
      { name: 'Oil, Ghee & Masala', img: 'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=150&auto=format&fit=crop&q=60' },
      { name: 'Dairy, Bread & Eggs', img: 'https://images.unsplash.com/photo-1550583724-b2692b85b150?w=150&auto=format&fit=crop&q=60' },
      { name: 'Cereals & Dry Fruits', img: 'https://images.unsplash.com/photo-1596484552834-6a58f850e0a1?w=150&auto=format&fit=crop&q=60' },
      { name: 'Chicken, Meat & Fish', img: 'https://images.unsplash.com/photo-1604503468506-a8da13d82791?w=150&auto=format&fit=crop&q=60' },
      { name: 'Instant & Frozen Food', img: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=150&auto=format&fit=crop&q=60' },
    ]
  },
  {
    title: 'Snacks & Drinks',
    items: [
      { name: 'Chips & Namkeens', img: 'https://images.unsplash.com/photo-1566478989037-eec170784d0b?w=150&auto=format&fit=crop&q=60' },
      { name: 'Ice Creams', img: 'https://images.unsplash.com/photo-1501443762811-c52940c6a2c3?w=150&auto=format&fit=crop&q=60' },
      { name: 'Drinks & Juices', img: 'https://images.unsplash.com/photo-1622483767028-3f66f32aef97?w=150&auto=format&fit=crop&q=60' },
      { name: 'Sweets & Chocolates', img: 'https://images.unsplash.com/photo-1581798459219-318e76aecc7b?w=150&auto=format&fit=crop&q=60' },
      { name: 'Tea, Coffee & Milk Drinks', img: 'https://images.unsplash.com/photo-1541167760496-1628856ab772?w=150&auto=format&fit=crop&q=60' },
      { name: 'Bakery & Biscuits', img: 'https://images.unsplash.com/photo-1555507036-ab1f4038808a?w=150&auto=format&fit=crop&q=60' },
      { name: 'Sauces & Spreads', img: 'https://images.unsplash.com/photo-1471193945509-9ad0617afabf?w=150&auto=format&fit=crop&q=60' },
    ]
  },
  {
    title: 'Beauty & Personal Care',
    items: [
      { name: 'Bath, Body & Grooming', img: 'https://images.unsplash.com/photo-1526947425960-945c6e72858f?w=150&auto=format&fit=crop&q=60' },
      { name: 'Baby Care', img: 'https://images.unsplash.com/photo-1519689680058-324335c77ebe?w=150&auto=format&fit=crop&q=60' },
      { name: 'Hair Care', img: 'https://images.unsplash.com/photo-1527799881376-127bb49c3038?w=150&auto=format&fit=crop&q=60' },
      { name: 'Healthcare & Pharma', img: 'https://images.unsplash.com/photo-1584017911766-d451b3d0e843?w=150&auto=format&fit=crop&q=60' },
      { name: 'Wellness & Hygiene', img: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=150&auto=format&fit=crop&q=60' },
      { name: 'Beauty & Fragrances', img: 'https://images.unsplash.com/photo-1541643600914-78b084683601?w=150&auto=format&fit=crop&q=60' },
    ]
  },
  {
    title: 'Household, Stationery & Lifestyle',
    items: [
      { name: 'Cleaning Essentials', img: 'https://images.unsplash.com/photo-1585421514284-efb74c2b69ba?w=150&auto=format&fit=crop&q=60' },
      { name: 'Stationery Supplies', img: 'https://images.unsplash.com/photo-1586075010923-2dd4570fb338?w=150&auto=format&fit=crop&q=60' },
      { name: 'Toys & Games', img: 'https://images.unsplash.com/photo-1558060370-d644479cb6f7?w=150&auto=format&fit=crop&q=60' },
      { name: 'Sports & Fitness', img: 'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?w=150&auto=format&fit=crop&q=60' },
      { name: 'Home & Kitchen', img: 'https://images.unsplash.com/photo-1584269600464-37b1b58a9fe7?w=150&auto=format&fit=crop&q=60' },
      { name: 'Electricals & Tools', img: 'https://images.unsplash.com/photo-1524294078988-0f34149ed411?w=150&auto=format&fit=crop&q=60' },
      { name: 'Fashion Accessories', img: 'https://images.unsplash.com/photo-1584917865442-de89df76afd3?w=150&auto=format&fit=crop&q=60' },
      { name: 'Pet Supplies', img: 'https://images.unsplash.com/photo-1583337130417-3346a1be7dee?w=150&auto=format&fit=crop&q=60' },
    ]
  },
  {
    title: 'Mobiles & Electronics',
    items: [
      { name: 'Mobiles', img: 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=150&auto=format&fit=crop&q=60' },
      { name: 'Electronics & Gadgets', img: 'https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?w=150&auto=format&fit=crop&q=60' },
      { name: 'Audio & Smart Watches', img: 'https://images.unsplash.com/photo-1508685096489-7aacd43bd3b1?w=150&auto=format&fit=crop&q=60' },
    ]
  }
];

const MITHILA_CATEGORIES = [
  {
    title: 'Mithila Specialities',
    items: [
      { name: 'Mithila Festival & Cultural', img: MithilaFestival },
      { name: 'Mithila Paridhan', img: MithilaParidhan },
      { name: 'Mithila Special Cuisines', img: MithilaCuisines },
      { name: 'Mithila Lac Bangles', img: MithilaBangles },
      { name: 'Mithila Handcrafted Items', img: MithilaDecor },
      { name: 'Mithila Pooja Needs', img: MithilaPooja },
      { name: 'Mithila Books & Panchang', img: MithilaBooks },
      { name: 'Mithila Achaar', img: MithilaAchaar }
    ]
  }
];


const FRESH_GROCERY_CATEGORIES = [
  {
    title: 'Fresh Produce',
    items: [
      { name: 'Fruits & Vegetables', img: 'https://images.unsplash.com/photo-1619546813926-a78fa6372cd2?w=150&auto=format&fit=crop&q=60' },
      { name: 'Fresh Fruits', img: 'https://images.unsplash.com/photo-1619546813926-a78fa6372cd2?w=150&auto=format&fit=crop&q=60' },
      { name: 'Fresh Vegetables', img: 'https://images.unsplash.com/photo-1540420773420-3366772f4999?w=150&auto=format&fit=crop&q=60' },
      { name: 'Exotics & Organic', img: 'https://images.unsplash.com/photo-1598170845058-32b9d6a5da37?w=150&auto=format&fit=crop&q=60' },
    ]
  },
  {
    title: 'Dairy & Breakfast',
    items: [
      { name: 'Dairy, Bread & Eggs', img: 'https://images.unsplash.com/photo-1550583724-b2692b85b150?w=150&auto=format&fit=crop&q=60' },
      { name: 'Milk & Butter', img: 'https://images.unsplash.com/photo-1550583724-b2692b85b150?w=150&auto=format&fit=crop&q=60' },
      { name: 'Bread & Pav', img: 'https://images.unsplash.com/photo-1509440159596-0249088772ff?w=150&auto=format&fit=crop&q=60' },
      { name: 'Paneer & Curd', img: 'https://images.unsplash.com/photo-1628088062854-d1870b4553da?w=150&auto=format&fit=crop&q=60' },
    ]
  },
  {
    title: 'Staples & Cooking Essentials',
    items: [
      { name: 'Atta, Rice & Dal', img: 'https://images.unsplash.com/photo-1586201375761-83865001e31c?w=150&auto=format&fit=crop&q=60' },
      { name: 'Oil, Ghee & Masala', img: 'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=150&auto=format&fit=crop&q=60' },
      { name: 'Cereals & Dry Fruits', img: 'https://images.unsplash.com/photo-1596484552834-6a58f850e0a1?w=150&auto=format&fit=crop&q=60' },
      { name: 'Spices & Seasonings', img: 'https://images.unsplash.com/photo-1596040033229-a9821ebd058d?w=150&auto=format&fit=crop&q=60' },
    ]
  },
  {
    title: 'Snacks & Packaged Food',
    items: [
      { name: 'Drinks & Juices', img: 'https://images.unsplash.com/photo-1622483767028-3f66f32aef97?w=150&auto=format&fit=crop&q=60' },
      { name: 'Chips & Namkeens', img: 'https://images.unsplash.com/photo-1566478989037-eec170784d0b?w=150&auto=format&fit=crop&q=60' },
      { name: 'Instant & Frozen Food', img: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=150&auto=format&fit=crop&q=60' },
      { name: 'Cleaning Essentials', img: 'https://images.unsplash.com/photo-1585421514284-efb74c2b69ba?w=150&auto=format&fit=crop&q=60' },
    ]
  }
];

// Remembers exactly where the user was on this page (section, subcategory,
// child category, scroll) so coming Back (e.g. from a product page) restores it.
const VIEW_STATE_KEY = 'categoriesPageViewState';

const Categories = () => {
  const { t } = useTranslation();
  const { currentLanguage } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();
  const navigationType = useNavigationType();
  const searchParams = new URLSearchParams(location.search);
  const flowParam = searchParams.get('flow') || searchParams.get('tab') || location.state?.flow;
  const storeFlow = useVendorStore((state) => state.activeFlow);
  const setActiveFlow = useVendorStore((state) => state.setActiveFlow);

  const [apiSections, setApiSections] = useState(null);
  const [loading, setLoading] = useState(true);

  // Compute canonical active flow based on URL param, store flow, or localStorage
  const currentFlow = useMemo(() => {
    if (flowParam === 'mithilak') return 'mithilak';
    if (flowParam === 'freshgrocery' || flowParam === 'fresh_grocery' || flowParam === 'groceries_fresh') return 'freshgrocery';
    if (flowParam === 'quickshop' || flowParam === 'quick_shop') return 'quickshop';
    if (flowParam === 'mithilakart' || flowParam === 'standard') return 'mithilakart';

    if (storeFlow) return storeFlow;

    if (localStorage.getItem('isMithilakFlow') === 'true') return 'mithilak';
    if (localStorage.getItem('isFreshGroceryFlow') === 'true') return 'freshgrocery';
    if (localStorage.getItem('isQuickShopFlow') === 'true') return 'quickshop';
    return 'mithilakart';
  }, [flowParam, storeFlow]);

  const isMithilakFlow = currentFlow === 'mithilak';
  const isFreshGroceryFlow = currentFlow === 'freshgrocery';
  const isQuickShopFlow = currentFlow === 'quickshop';
  const isMithilakartFlow = !isMithilakFlow && !isFreshGroceryFlow && !isQuickShopFlow;

  // Keep store and localStorage strictly in sync
  useEffect(() => {
    if (currentFlow) {
      setActiveFlow(currentFlow);
    }
  }, [currentFlow, setActiveFlow]);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      try {
        const commerceFlow = isMithilakFlow
          ? 'mithilak'
          : isFreshGroceryFlow
            ? 'fresh_grocery'
            : isQuickShopFlow
              ? 'quick_shop'
              : 'standard';

        const fallback = isMithilakFlow
          ? MITHILA_CATEGORIES
          : isFreshGroceryFlow
            ? FRESH_GROCERY_CATEGORIES
            : isQuickShopFlow
              ? QUICK_SHOP_CATEGORIES
              : SECTIONS;

        const data = await getCategories({ commerceFlow });
        if (!cancelled) {
          setApiSections(mapCategorySections(data, fallback, currentLanguage));
        }
      } catch {
        if (!cancelled) setApiSections(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [isMithilakFlow, isQuickShopFlow, isFreshGroceryFlow, currentLanguage]);

  const rawSectionsList = apiSections?.length
    ? apiSections
    : isMithilakFlow
      ? MITHILA_CATEGORIES
      : isFreshGroceryFlow
        ? FRESH_GROCERY_CATEGORIES
        : isQuickShopFlow
          ? QUICK_SHOP_CATEGORIES
          : SECTIONS;

  const sectionsList = (rawSectionsList || []).filter(
    (section) => section && Array.isArray(section.items) && section.items.length > 0
  );

  const pageBg = isMithilakFlow 
    ? 'bg-[#F5F9FA]' 
    : isFreshGroceryFlow 
      ? 'bg-[#FFF8EE]' 
      : (isQuickShopFlow ? 'bg-[#FFF9F5]' : 'bg-[#F6F8F3]');

  const headerBg = isMithilakFlow 
    ? 'bg-[color:var(--ml-primary,#207C8A)]' 
    : isFreshGroceryFlow 
      ? 'bg-[color:var(--fg-primary,#D9A21B)]' 
      : (isQuickShopFlow ? 'bg-gradient-to-r from-[color:var(--qs-primary,#F26522)] to-[#FF8C00]' : 'bg-[#3E5A44]');

  const headerTextColor = 'text-white';

  const textPrimary = isMithilakFlow 
    ? 'text-[color:var(--ml-primary,#207C8A)]' 
    : isFreshGroceryFlow 
      ? 'text-[color:var(--fg-primary,#D9A21B)]' 
      : (isQuickShopFlow ? 'text-[color:var(--qs-primary,#F26522)]' : 'text-[#3E5A44]');

  const activeIndicatorColor = isMithilakFlow 
    ? 'bg-[color:var(--ml-primary,#207C8A)]' 
    : isFreshGroceryFlow 
      ? 'bg-[color:var(--fg-primary,#D9A21B)]' 
      : (isQuickShopFlow ? 'bg-[color:var(--qs-primary,#F26522)]' : 'bg-[color:var(--mk-primary,#65B842)]');

  const [activeSectionIndex, setActiveSectionIndex] = React.useState(0);
  const [selectedSubCategory, setSelectedSubCategory] = React.useState(null);
  const rightContentRef = React.useRef(null);

  const sidebarRef = React.useRef(null);
  const appliedSelectionRef = React.useRef(null);
  const savedScrollRef = React.useRef(0);

  // Child category whose products are open in this page (lives in history state).
  const openChild = location.state?.catChild || null;
  const marketplaceTab = isMithilakFlow ? 'mithilak' : isFreshGroceryFlow ? 'groceries_fresh' : isQuickShopFlow ? 'quick_shop' : 'mithilakart';

  // Reload / deep link into a child view: rebuild the parent selection from its id.
  React.useEffect(() => {
    if (loading || !openChild || selectedSubCategory) return;
    if (!openChild.parentId) {
      // Opened straight from a section's grid: just reselect that section.
      const sIdx = sectionsList.findIndex((s) => (openChild.sectionId != null && String(s.id) === String(openChild.sectionId))
        || s.items.some((it) => String(it.id) === String(openChild.id)));
      if (sIdx >= 0) setActiveSectionIndex(sIdx);
      return;
    }
    for (let i = 0; i < sectionsList.length; i += 1) {
      const parent = sectionsList[i].items.find((it) => String(it.id) === String(openChild.parentId));
      if (parent) {
        setActiveSectionIndex(i);
        setSelectedSubCategory(parent);
        return;
      }
    }
  }, [loading, openChild, selectedSubCategory, sectionsList]);

  // Coming back from a child's products: put the grid back exactly where it was.
  const prevChildIdRef = React.useRef(null);
  React.useEffect(() => {
    const prev = prevChildIdRef.current;
    const now = openChild?.id || null;
    prevChildIdRef.current = now;
    if (!rightContentRef.current || prev === now) return;
    const top = now ? 0 : savedScrollRef.current;
    requestAnimationFrame(() => { if (rightContentRef.current) rightContentRef.current.scrollTop = top; });
  }, [openChild?.id]);

  const pendingScrollRef = React.useRef(null); // scroll to apply after the next view change
  const scrollTopRef = React.useRef(0);
  const viewStateRef = React.useRef(null);

  viewStateRef.current = {
    key: `${location.key}|${currentFlow}`,
    sectionIndex: activeSectionIndex,
    sectionId: sectionsList[activeSectionIndex]?.id || null,
    subId: selectedSubCategory?.id || null,
    subName: selectedSubCategory?.rawName || selectedSubCategory?.name || null,
  };

  // Persist the current view when leaving the page so Back returns to it.
  React.useEffect(() => () => {
    try {
      sessionStorage.setItem(VIEW_STATE_KEY, JSON.stringify({ ...viewStateRef.current, scrollTop: scrollTopRef.current }));
    } catch { /* storage unavailable */ }
  }, []);

  // Deep link from the landing page (Shop by Categories): pre-select the clicked
  // category so it behaves exactly like browsing there via the bottom Category icon.
  React.useEffect(() => {
    if (loading) return;
    const key = `${location.key}|${currentFlow}`;
    if (appliedSelectionRef.current === key) return;

    // Returning via Back: restore exactly the view the user left from.
    if (navigationType === 'POP') {
      let snap = null;
      try { snap = JSON.parse(sessionStorage.getItem(VIEW_STATE_KEY) || 'null'); } catch { snap = null; }
      if (snap && snap.key === key) {
        appliedSelectionRef.current = key;
        let sIdx = snap.sectionId ? sectionsList.findIndex((s) => String(s.id) === String(snap.sectionId)) : -1;
        if (sIdx < 0 && snap.sectionIndex < sectionsList.length) sIdx = snap.sectionIndex;
        if (sIdx < 0) return;
        const items = sectionsList[sIdx]?.items || [];
        const sub = (snap.subId || snap.subName)
          ? items.find((it) => (snap.subId && String(it.id) === String(snap.subId)) || (snap.subName && (it.rawName || it.name) === snap.subName))
          : null;
        setActiveSectionIndex(sIdx);
        setSelectedSubCategory(sub && sub.children?.length > 0 ? sub : null);
        // The child's products (if any) come back via history state; only the grid scroll is restored here.
        if (!openChild) pendingScrollRef.current = snap.scrollTop || 0;
        requestAnimationFrame(() => {
          sidebarRef.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'nearest' });
        });
        return;
      }
    }

    const wantedId = location.state?.categoryId ? String(location.state.categoryId) : null;
    const wantedName = String(location.state?.category || '').trim().toLowerCase();
    if (!wantedId && !wantedName) return;
    appliedSelectionRef.current = key;

    const sameName = (...names) => !!wantedName && names.some((n) => String(n || '').trim().toLowerCase() === wantedName);
    let sIdx = sectionsList.findIndex((s) => (wantedId && String(s.id) === wantedId) || sameName(s.rawTitle, s.title));
    let item = null;
    if (sIdx < 0) {
      for (let i = 0; i < sectionsList.length && sIdx < 0; i += 1) {
        const found = sectionsList[i].items.find((it) => (wantedId && String(it.id) === wantedId) || sameName(it.rawName, it.name));
        if (found) { sIdx = i; item = found; }
      }
    }
    if (sIdx < 0) return;
    setActiveSectionIndex(sIdx);
    setSelectedSubCategory(item && item.children?.length > 0 ? item : null);
    // Bring the selected sidebar entry into view.
    requestAnimationFrame(() => {
      sidebarRef.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'nearest' });
    });
  }, [loading, sectionsList, location.key, currentFlow, navigationType]);


  // Section / subcategory change: jump to the top (or to a restored position).
  // The child-products view manages its own scroll (see the openChild effect above).
  React.useEffect(() => {
    const el = rightContentRef.current;
    if (!el || openChild) return;
    el.scrollTop = pendingScrollRef.current ?? 0;
    scrollTopRef.current = el.scrollTop;
    pendingScrollRef.current = null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSectionIndex, selectedSubCategory]);

  const checkingRef = React.useRef(false);
  const handleCategoryItemClick = (item) => {
    // If the category has Level 3 subcategories, display them inside this page!
    if (item.children && item.children.length > 0) {
      setSelectedSubCategory(item);
      return;
    }

    openCategory(item);
  };

  // One rule for every category tap (section grid, subcategory grid, "View All"):
  // at least one product -> its product page; none -> stay here with "No products here yet".
  const openCategory = (item) => {
    if (!item?.id) { goToProductPage(item); return; }
    if (checkingRef.current) return;
    checkingRef.current = true;
    getCategoryProducts(item.id, { marketplaceTab, page: 1, limit: 1 })
      .then((res) => extractList(res?.data ?? res).length > 0)
      .catch(() => true) // can't tell: use the normal product page
      .then((hasProducts) => {
        if (hasProducts) goToProductPage(item);
        else openCategoryProducts(item);
      })
      .finally(() => { checkingRef.current = false; });
  };

  const goToProductPage = (item) => {
    if (isMithilakFlow) {
      localStorage.setItem('isMithilakFlow', 'true');
      localStorage.setItem('isQuickShopFlow', 'false');
      navigate('/mithilak/category', { state: { category: item.name, categoryId: item.id } });
    } else if (isFreshGroceryFlow) {
      localStorage.setItem('isQuickShopFlow', 'true');
      localStorage.setItem('isMithilakFlow', 'false');
      navigate('/fresh-grocery/category', { state: { category: item.name, categoryId: item.id } });
    } else if (isQuickShopFlow) {
      localStorage.setItem('isQuickShopFlow', 'true');
      localStorage.setItem('isMithilakFlow', 'false');
      navigate('/quick-shop/category', { state: { category: item.name, categoryId: item.id } });
    } else {
      if (!item.id && item.path) { navigate(item.path); return; } // built-in default list
      // Name + id: the id picks exactly this category (the old subcategory path pointed at its parent's name).
      const qs = `category=${encodeURIComponent(item.rawName || item.name)}${item.id ? `&categoryId=${encodeURIComponent(item.id)}` : ''}&tab=mithilakart`;
      navigate(`/category-products?${qs}`);
    }
  };

  // Opens a child category's products IN this page. It is pushed as its own history
  // entry (state.catChild) so the browser/phone Back button and the on-screen arrows
  // both return to the subcategory grid the shopper tapped from — same section, same
  // parent, same scroll position — instead of leaving for a separate page.
  const openCategoryProducts = (subItem) => {
    if (!subItem?.id) return;
    savedScrollRef.current = rightContentRef.current?.scrollTop || 0;
    const { categoryId: _c, category: _n, ...rest } = location.state || {}; // a deep-link must not re-apply and undo the selection
    navigate(`${location.pathname}${location.search}`, {
      state: {
        ...rest,
        catChild: {
          id: String(subItem.id),
          name: subItem.name,
          parentId: selectedSubCategory?.id ? String(selectedSubCategory.id) : null,
          parentName: selectedSubCategory && String(selectedSubCategory.id) !== String(subItem.id) ? selectedSubCategory.name : '',
          // Set when the category sits directly in a section (no parent): lets a reload find the section again.
          sectionId: selectedSubCategory ? null : (sectionsList[activeSectionIndex]?.id ?? null),
        },
      },
    });
  };
  const handleSubCategoryClick = openCategory;

  const closeChild = () => navigate(-1);

  const handleViewAllForSubCategory = () => {
    if (selectedSubCategory) openCategory(selectedSubCategory);
  };

  const search = useHeaderSearch();
  // Heading = name of the header tab the shopper is in (Mithilakart / Mithilak / Quick Shop).
  const pageTitle = isFreshGroceryFlow ? t('categoriesPage.freshGroceries') : (() => {
    const tabId = isMithilakFlow ? 'mithilak' : isQuickShopFlow ? 'quickshop' : 'mithilakart';
    const fallbackKey = isMithilakFlow ? 'nav.mithilak' : isQuickShopFlow ? 'nav.quickShop' : 'home.title';
    const tab = getStoredHeaderTabs().find((tb) => tb.id === tabId);
    if (!tab) return t(fallbackKey);
    return tab.i18nKey ? t(tab.i18nKey, { defaultValue: tab.label }) : tab.label;
  })();

  return (
    <div className={`${pageBg} h-[calc(100dvh-var(--safe-bottom))] overflow-hidden flex flex-col font-roboto text-slate-800 relative`}>
      {/* Global Repeating Mithila Art Page Background Texture */}
      {(isFreshGroceryFlow || !(isMithilakFlow || isQuickShopFlow)) && (
        <div 
          className="fixed inset-0 pointer-events-none z-0 bg-repeat opacity-[0.03] select-none"
          style={{
            backgroundImage: "url('/Screenshot 2026-07-17 130906.png')",
            backgroundSize: '360px',
          }}
        />
      )}

      {/* Header */}
      <div className={`sticky top-0 z-50 ${headerBg} px-4 py-3.5 flex items-center justify-between shadow-sm transition-colors`}>
        {search.open ? (
          <div className="w-full -my-1.5"><HeaderSearchBar search={search} section={pageTitle} /></div>
        ) : (<>
        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              if (openChild) {
                closeChild();
              } else if (selectedSubCategory) {
                setSelectedSubCategory(null);
              } else {
                navigate(-1);
              }
            }}
            className={`p-0.5 active:scale-95 transition-transform ${headerTextColor}`}
          >
            <ArrowLeft size={22} />
          </button>
          <h1 className={`text-[19px] font-black tracking-tight ${headerTextColor}`}>
            {pageTitle}
          </h1>
        </div>
        <button
          onClick={search.openSearch}
          aria-label="Search"
          data-testid="header-search-open"
          className={`p-1 active:scale-95 transition-transform ${headerTextColor}`}
        >
          <Search size={22} />
        </button>
        </>)}
      </div>

      {/* Split-pane Layout (All Screen Sizes — scrollable category tabs + content) */}
      <div className="flex relative z-10 flex-1 min-h-0 overflow-hidden md:max-w-5xl md:mx-auto md:w-full md:border-x md:border-slate-200/70 md:shadow-sm">
        {/* Covers the page instead of replacing it, so closing the search finds it as it was. */}
        <HeaderSearchResults search={search} marketplaceTab={marketplaceTab} className="absolute inset-0 z-40 overflow-y-auto overscroll-contain" />
        {/* Left Sidebar */}
        <div ref={sidebarRef} className="w-[100px] md:w-[190px] lg:w-[220px] flex-shrink-0 bg-slate-50 border-r border-slate-200/80 overflow-y-auto overscroll-contain no-scrollbar pb-24">
          {sectionsList.map((section, sIdx) => {
            const isActive = activeSectionIndex === sIdx;
            const sectionImg = section.items[0]?.img;
            return (
              <button
                key={sIdx}
                data-active={isActive ? 'true' : 'false'}
                onClick={() => {
                  if (openChild) {
                    // Switching section leaves the child's products; drop its history state.
                    const { catChild: _closed, ...rest } = location.state || {};
                    navigate(`${location.pathname}${location.search}`, { replace: true, state: rest });
                  }
                  setActiveSectionIndex(sIdx);
                  setSelectedSubCategory(null);
                }}
                className={`w-full py-4 px-1.5 flex flex-col items-center gap-1.5 border-b border-slate-100 relative transition-all duration-200 ${
                  isActive 
                    ? `bg-white font-black ${SIDEBAR_ACTIVE_SHADOW}`
                    : 'hover:bg-white/60'
                }`}
              >
                {/* Active Indicator Bar on the left */}
                {isActive && (
                  <div className={`absolute left-0 top-0 bottom-0 w-[4px] rounded-r ${activeIndicatorColor}`} />
                )}
                
                {/* Category Thumbnail */}
                {sectionImg && (
                  <div className="w-11 h-11 rounded-full bg-slate-100 overflow-hidden flex items-center justify-center border border-slate-200/50 p-0.5 shadow-sm">
                    <img 
                      src={sectionImg || DEFAULT_PRODUCT_IMAGE} 
                      alt={tName(section.title)} 
                      onError={handleImageError}
                      className="w-full h-full object-cover rounded-full" loading="lazy" decoding="async" />
                  </div>
                )}
                
                <span className={`text-[13px] text-center leading-[1.25] break-words w-full ${
                  isActive
                    ? `${textPrimary} font-bold`
                    : 'text-slate-900 font-medium'
                }`}>
                  {tName(section.title)}
                </span>
              </button>
            );
          })}
        </div>

        {/* Right Content Area */}
        <div
          ref={rightContentRef}
          onScroll={(e) => { scrollTopRef.current = e.currentTarget.scrollTop; }}
          className="flex-1 bg-white overflow-y-auto overscroll-contain pb-24 p-3 min-[360px]:p-4">
          {!openChild && !selectedSubCategory && <PageBanners page="categories" className="mb-3" />}
          {openChild ? (
            <CategoryProductsPanel
              key={openChild.id}
              categoryId={openChild.id}
              categoryName={tName(openChild.name)}
              parentName={tName(openChild.parentName || '')}
              marketplaceTab={marketplaceTab}
              backLabel={openChild.parentId ? 'Back to subcategories' : 'Back to categories'}
              onBack={closeChild}
            />
          ) : selectedSubCategory ? (
            <div className="space-y-4 animate-in fade-in duration-200">
              {/* Back button & Title Header */}
              <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
                <button
                  onClick={() => setSelectedSubCategory(null)}
                  className="p-1.5 rounded-full bg-slate-100 text-slate-700 hover:bg-slate-200 active:scale-95 transition-all flex items-center justify-center shadow-xs"
                  aria-label={t('common.back')}
                >
                  <ArrowLeft size={16} />
                </button>
                <div className="flex-1 min-w-0">
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    {tName(sectionsList[activeSectionIndex]?.title)}
                  </div>
                  <h2 className="text-[14px] font-black text-slate-800 tracking-tight uppercase break-words leading-tight">
                    {tName(selectedSubCategory.name)}
                  </h2>
                </div>
              </div>

              {/* View All banner for this parent subcategory */}
              <button
                onClick={handleViewAllForSubCategory}
                className="w-full px-3 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500/10 to-teal-500/10 border border-emerald-500/20 text-emerald-800 flex items-center justify-between text-[11px] font-extrabold active:scale-[0.98] transition-transform shadow-xs"
              >
                <span>{t('common.allProductsOf', { name: tName(selectedSubCategory.name) })}</span>
                <span className="text-[10px] bg-[#6FAE4A] text-white px-2.5 py-0.5 rounded-full font-black">{t('common.viewAll')} →</span>
              </button>

              {/* 3-Column Grid of Level 3 Subcategories */}
              <div>
                <h3 className="text-[11px] font-bold text-slate-500 tracking-tight mb-3 uppercase">
                  Explore Subcategories ({selectedSubCategory.children?.length || 0})
                </h3>
                <div className="grid grid-cols-3 gap-x-2 gap-y-4">
                  {selectedSubCategory.children?.map((sub, idx) => (
                    <div
                      key={idx}
                      onClick={() => handleSubCategoryClick(sub)}
                      className="flex flex-col items-center gap-1.5 cursor-pointer active:scale-95 transition-transform"
                    >
                      {/* Image fills the whole tile; the name sits below it, outside the image. */}
                      <div className="w-full aspect-square rounded-2xl bg-slate-50 border border-slate-100 overflow-hidden relative shadow-[0_2px_6px_rgba(0,0,0,0.03)] hover:border-emerald-300 transition-colors">
                        <img
                          src={sub.img || DEFAULT_PRODUCT_IMAGE}
                          alt={tName(sub.name)}
                          onError={handleImageError}
                          className="absolute inset-0 w-full h-full object-cover"
                          loading="lazy"
                          decoding="async"
                        />
                      </div>
                      <span className="text-[12.5px] min-[360px]:text-[13px] font-medium text-slate-900 text-center leading-[1.25] break-words w-full">
                        {tName(sub.name)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : sectionsList[activeSectionIndex] && (
            <div className="space-y-6">
              <div>
                <h2 className="text-[13px] font-black text-slate-800 tracking-tight mb-4 uppercase">
                  {tName(sectionsList[activeSectionIndex].title)}
                </h2>
                
                {/* 3-Column Grid of Subcategories */}
                <div className="grid grid-cols-3 gap-x-2 gap-y-4">
                  {sectionsList[activeSectionIndex].items.map((item, idx) => (
                    <div 
                      key={idx}
                      onClick={() => handleCategoryItemClick(item)}
                      className="flex flex-col items-center gap-1.5 cursor-pointer active:scale-95 transition-transform"
                    >
                      <div className="relative w-full">
                        <div className="w-full aspect-square rounded-2xl bg-slate-50 border border-slate-100 overflow-hidden relative shadow-[0_2px_6px_rgba(0,0,0,0.03)]">
                          <img
                            src={item.img || DEFAULT_PRODUCT_IMAGE}
                            alt={tName(item.name)}
                            onError={handleImageError}
                            className="absolute inset-0 w-full h-full object-cover" loading="lazy" decoding="async" />
                        </div>
                        {item.children && item.children.length > 0 && (
                          <div className="absolute -bottom-1 -right-1 bg-[#6FAE4A] text-white text-[9px] font-black px-1.5 py-0.5 rounded-full shadow-xs">
                            {item.children.length}
                          </div>
                        )}
                      </div>
                      <span className="text-[12.5px] min-[360px]:text-[13px] font-medium text-slate-900 text-center leading-[1.25] break-words w-full">
                        {tName(item.name).replace('Mithila ', '')}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Extra banner or explore section */}
              <div className="mt-8 pt-4 border-t border-slate-100">
                <h3 className="text-[11px] font-black text-slate-400 uppercase tracking-wider mb-3">{t('categoriesPage.exploreMore')}</h3>
                <div className="bg-gradient-to-r from-amber-50 to-orange-50 rounded-2xl p-3 border border-amber-100/50 flex items-center justify-between">
                  <div className="space-y-0.5">
                    <p className="text-[11px] font-black text-amber-900">{t('categoriesPage.trendingIn', { name: tName(sectionsList[activeSectionIndex].title) })}</p>
                    <p className="text-[9px] text-amber-700/80">{t('categoriesPage.newestArrivals')}</p>
                  </div>
                  <button 
                    onClick={() => {
                      const firstItem = sectionsList[activeSectionIndex].items[0];
                      if (firstItem) handleCategoryItemClick(firstItem);
                    }}
                    className="px-2.5 py-1 text-[9px] font-black bg-amber-600 text-white rounded-lg shadow-sm active:scale-95 transition-transform"
                  >
                    {t('common.viewAll')}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

    </div>
  );
};

export default Categories;

