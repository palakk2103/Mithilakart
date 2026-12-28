import { parsePrice } from '../../../shared/utils/priceFormatter';
import { DEFAULT_PRODUCT_IMAGE, getImageUrl } from '../../../shared/utils/imageUtils';

export { DEFAULT_PRODUCT_IMAGE };

export const extractList = (data) => {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.items)) return data.items;
  if (Array.isArray(data?.products)) return data.products;
  if (Array.isArray(data?.coupons)) return data.coupons;
  if (Array.isArray(data?.data)) return data.data;
  return [];
};

export const getEntityId = (entity) => entity?.id || entity?._id || '';

export const getProductImage = (product, fallback = DEFAULT_PRODUCT_IMAGE) => {
  let rawUrl = null;
  if (product?.image) rawUrl = product.image;
  else if (product?.img) rawUrl = product.img;
  else if (product?.imageUrl) rawUrl = product.imageUrl;
  else if (Array.isArray(product?.images) && product.images.length > 0) {
    const first = product.images[0];
    rawUrl = typeof first === 'string' ? first : first?.url;
  }
  return rawUrl ? getImageUrl(rawUrl) : fallback;
};

export const formatDisplayPrice = (value) => {
  const parsed = parsePrice(value);
  return parsed.toLocaleString('en-IN', { maximumFractionDigits: 0 });
};

export const calcDiscountLabel = (price, mrp) => {
  const p = parsePrice(price);
  const m = parsePrice(mrp);
  if (!m || m <= p) return '';
  return `${Math.round(((m - p) / m) * 100)}% off`;
};

export const mapProductForCard = (product, fallbackImage = '', lang = '') => {
  const rawId = getEntityId(product);
  const listingId = product.listingId || undefined;
  const productId = product.productId || rawId;
  const price = product.price ?? product.salePrice ?? 0;
  const mrp = product.mrp ?? product.oldPrice ?? product.mrp;
  const currentLang = lang || localStorage.getItem('user_language') || 'en';
  const localizedTitle = (currentLang !== 'en' && (product.translations?.[currentLang]?.title || product.translations?.[currentLang]?.name))
    || product.title
    || product.name
    || 'Product';

  return {
    id: productId || rawId,
    listingId,
    productId,
    marketplaceTab: product.marketplaceTab,
    commerceFlows: product.commerceFlows || (product.marketplaceTab ? [product.marketplaceTab] : []),
    deliveryPromiseMinutes: product.deliveryPromiseMinutes,
    deliveryLabel: product.deliveryLabel,
    deliveryEtaText: product.deliveryEtaText || (product.deliveryPromiseMinutes ? `${product.deliveryPromiseMinutes} mins` : undefined),
    pickupCoordinates: product.pickupCoordinates || null,
    city: product.city || null,
    title: localizedTitle,
    name: localizedTitle,
    originalTitle: product.title || product.name,
    translations: product.translations || {},
    brand: product.brand || '',
    price: formatDisplayPrice(price),
    oldPrice: mrp ? formatDisplayPrice(mrp) : undefined,
    mrp: mrp ? formatDisplayPrice(mrp) : undefined,
    // Real rating/review data only — a product with none shows no badge
    // rather than a fabricated "4.2 (120)".
    rating: product.rating > 0 ? Number(product.rating) : 0,
    reviewCount: product.reviewCount > 0 ? Number(product.reviewCount) : 0,
    image: getProductImage(product, fallbackImage),
    img: getProductImage(product, fallbackImage),
    discount: product.discount || calcDiscountLabel(price, mrp),
    off: product.off || product.discount || calcDiscountLabel(price, mrp),
    // Delivery promise must come from the backend (courier serviceability /
    // fulfillment ETA) — never fabricated here. undefined when not provided.
    delivery: product.deliveryLabel || product.delivery || undefined,
    stock: product.stock ?? product.availableStock,
    categoryId: product.categoryId,
    subcategoryId: product.subcategoryId,
    category: product.category,
    description: product.description || product.shortDescription || '',
    tags: Array.isArray(product.tags) ? product.tags : [],
    rawPrice: parsePrice(price),
    rawMrp: parsePrice(mrp),
    popularity: Number(product.popularity ?? product.salesCount ?? product.ordersCount ?? product.reviewCount ?? 0),
    createdAt: product.createdAt,
  };
};

export const mapProductForDetail = (product, fallbackImage = '') => {
  const card = mapProductForCard(product, fallbackImage);
  const price = parsePrice(product.price ?? product.salePrice);
  const mrp = parsePrice(product.mrp ?? product.oldPrice);

  return {
    ...card,
    name: card.title,
    description: product.description || '',
    commerceFlows: product.commerceFlows || card.commerceFlows || [],
    deliveryEtaText: product.deliveryEtaText || card.deliveryEtaText || undefined,
    pickupCoordinates: product.pickupCoordinates || card.pickupCoordinates || null,
    city: product.city || card.city || null,
    images: Array.isArray(product.images)
      ? product.images.map((img) => (typeof img === 'string' ? img : img.url)).filter(Boolean)
      : [card.image].filter(Boolean),
    videos: Array.isArray(product.videos)
      ? product.videos.map((vid) => (typeof vid === 'string' ? vid : vid.url)).filter(Boolean)
      : [],
    variants: product.variants || [],
    availableStock: product.availableStock ?? null,
    tags: product.tags || [],
    attributes: product.attributes || {},
    ratingCount: product.reviewCount ?? product.ratingCount ?? 0,
    discount: card.discount || calcDiscountLabel(price, mrp),
  };
};

export const mapCartItem = (item, lang = '') => {
  const currentLang = lang || localStorage.getItem('user_language') || 'en';
  const localizedName = (currentLang !== 'en' && (item.translations?.[currentLang]?.title || item.translations?.[currentLang]?.name))
    || item.name
    || item.title
    || 'Product';

  return {
    cartId: item.itemKey || item.id || getEntityId(item),
    id: item.productId || getEntityId(item),
    productId: item.productId || getEntityId(item),
    variantId: item.variantId,
    name: localizedName,
    title: localizedName,
    originalTitle: item.name || item.title,
    translations: item.translations || {},
    price: item.unitPrice ?? item.price ?? 0,
    oldPrice: item.mrp ?? item.oldPrice,
    qty: item.quantity ?? item.qty ?? 1,
    quantity: item.quantity ?? item.qty ?? 1,
    image: getProductImage(item),
    img: getProductImage(item),
    marketplaceTab: item.marketplaceTab || item.tab || null,
    commerceFlow: item.commerceFlow || null,
    deliveryPromiseMinutes: item.deliveryPromiseMinutes || null,
    listingId: item.listingId || null,
    // A customised package line: which package, and the items ticked in it.
    packageId: item.packageId || null,
    selectedItemIds: item.selectedItemIds || null,
    stock: item.availableStock ?? null,
    // Highest quantity the shopper may reach: admin purchase limit and stock, whichever is lower.
    maxQuantity: item.maxQuantity || item.availableStock || null,
  };
};

export const mapOrderForList = (order) => ({
  id: order.orderNumber || getEntityId(order),
  orderNumber: order.orderNumber || getEntityId(order),
  mongoId: getEntityId(order),
  status: order.status || 'Pending',
  createdAt: order.createdAt || null,
  placedAt: order.createdAt || null,
  date: order.createdAt
    ? new Date(order.createdAt).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : order.date || '',
  total: order.total,
  items: (order.sellerSubOrders || [])
    .flatMap((sub) => sub.items || [])
    .map((item) => ({
      id: item.productId || getEntityId(item),
      productId: item.productId || getEntityId(item),
      name: item.name || item.title || 'Product',
      price: formatDisplayPrice(item.unitPrice ?? item.lineTotal ?? item.price),
      image: getProductImage(item),
    })),
});

export const mapOrderDetail = (data) => {
  const order = data?.order || data;
  const addr = order?.address || order?.addressSnapshot || {};
  const items = (data?.items || order?.items || []).map((item) => ({
    id: getEntityId(item),
    orderItemId: getEntityId(item),
    productId: item.productId || getEntityId(item),
    listingId: item.listingId || null,
    packageId: item.packageId || item.customization?.packageId || null,
    name: item.name || item.title || 'Product',
    price: formatDisplayPrice(item.unitPrice ?? item.lineTotal ?? item.price),
    oldPrice: item.mrp ? formatDisplayPrice(item.mrp) : undefined,
    image: getProductImage(item),
    quantity: item.quantity ?? 1,
  }));

  const formatStatus = (status) => (status || 'pending').replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

  return {
    id: order.orderNumber || getEntityId(order),
    mongoId: getEntityId(order),
    orderNumber: order.orderNumber || getEntityId(order),
    status: formatStatus(order.status),
    rawStatus: order.status || 'pending',
    createdAt: order.createdAt || data?.createdAt || null,
    placedAt: order.createdAt || data?.createdAt || null,
    date: order.createdAt
      ? new Date(order.createdAt).toLocaleDateString('en-GB', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        })
      : '',
    total: order.total,
    deliveryCharge: order.deliveryCharge ?? 0,
    subtotal: order.subtotal,
    discount: order.discount ?? order.couponDiscount ?? 0,
    tax: order.tax ?? 0,
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    fulfilmentType: order.fulfilmentType,
    fulfillmentType: order.fulfillment?.type || order.fulfilmentType,
    commerceFlow: order.commerceFlow || data?.commerceFlow || null,
    marketplaceTab: order.marketplaceTab || null,
    fulfillment: order.fulfillment || data?.fulfillment || null,
    deliveryMode: order.fulfillment?.deliveryMode || order.deliveryMode || null,
    address: {
      name: addr.name || '',
      phone: addr.phone || '',
      line1: addr.line1 || addr.addressLine || '',
      city: addr.city || '',
      state: addr.state || '',
      pincode: addr.pincode || '',
      lat: addr.lat ?? addr.latitude ?? null,
      lng: addr.lng ?? addr.longitude ?? null,
    },
    items: items.length
      ? items
      : (order.sellerSubOrders || [])
          .flatMap((sub) => sub.items || [])
          .map((item) => ({
            productId: item.productId || null,
            listingId: item.listingId || null,
            packageId: item.customization?.packageId || null,
            name: item.name || 'Product',
            price: formatDisplayPrice(item.unitPrice ?? item.lineTotal),
            image: getProductImage(item),
            quantity: item.quantity ?? 1,
          })),
    tracking: data?.tracking || [],
    shipment: order.shipment || data?.shipment || null,
    assignment: data?.assignment || null,
    partnerLocation: data?.partnerLocation || null,
    destination: data?.destination || null,
    deliveryOtp: data?.deliveryOtp || data?.assignment?.deliveryOtp || null,
  };
};

export const mapCategorySections = (categories, fallbackSections = [], lang = 'en') => {
  const list = extractList(categories);
  if (!list.length) return fallbackSections;

  return list.map((cat) => {
    const rawChildren = Array.isArray(cat.children) ? cat.children : [];
    const localizedTitle = (lang && lang !== 'en' && cat.translations?.[lang]?.name) || cat.name;
    const items = rawChildren.length > 0
      ? rawChildren.map((child) => {
          const localizedChildName = (lang && lang !== 'en' && child.translations?.[lang]?.name) || child.name;
          const subChildren = Array.isArray(child.children)
            ? child.children.map((sub) => {
                const localizedSubName = (lang && lang !== 'en' && sub.translations?.[lang]?.name) || sub.name;
                return {
                  name: localizedSubName,
                  rawName: sub.name,
                  img: getImageUrl(sub.imageUrl || sub.iconUrl || child.imageUrl || child.iconUrl || DEFAULT_PRODUCT_IMAGE),
                  path: `/category-products?category=${encodeURIComponent(child.name)}&subcategory=${encodeURIComponent(sub.name)}`,
                  id: getEntityId(sub),
                  children: sub.children || [],
                };
              })
            : [];

          return {
            name: localizedChildName,
            rawName: child.name,
            img: getImageUrl(child.imageUrl || child.iconUrl || cat.imageUrl || cat.iconUrl || DEFAULT_PRODUCT_IMAGE),
            path: `/category-products?category=${encodeURIComponent(child.name)}`,
            id: getEntityId(child),
            children: subChildren,
          };
        })
      : [
          {
            name: localizedTitle,
            rawName: cat.name,
            img: getImageUrl(cat.imageUrl || cat.iconUrl || DEFAULT_PRODUCT_IMAGE),
            path: `/category-products?category=${encodeURIComponent(cat.name)}`,
            id: getEntityId(cat),
            children: [],
          },
        ];

    return {
      title: localizedTitle,
      rawTitle: cat.name,
      id: getEntityId(cat),
      items,
    };
  });
};

export const findCategoryByName = (categories, name) => {
  const normalized = (name || '').toLowerCase().trim();
  if (!normalized) return null;
  const list = extractList(categories);

  // Pass 1: Exact match by name or slug
  const walkExact = (nodes) => {
    for (const node of nodes) {
      const nodeName = (node.name || '').toLowerCase().trim();
      const nodeSlug = (node.slug || '').toLowerCase().trim();
      if (nodeName === normalized || nodeSlug === normalized) return node;
      if (node.children?.length) {
        const found = walkExact(node.children);
        if (found) return found;
      }
    }
    return null;
  };
  const exact = walkExact(list);
  if (exact) return exact;

  // Pass 2: Fallback partial match
  const walkPartial = (nodes) => {
    for (const node of nodes) {
      const nodeName = (node.name || '').toLowerCase().trim();
      if (nodeName.includes(normalized) || normalized.includes(nodeName)) return node;
      if (node.children?.length) {
        const found = walkPartial(node.children);
        if (found) return found;
      }
    }
    return null;
  };
  return walkPartial(list);
};

export const mapWishlistItem = (product, fallbackImage = '') => mapProductForCard(product, fallbackImage);

export const mapCoupon = (coupon) => ({
  code: coupon.code,
  discount:
    coupon.type === 'percentage'
      ? `${coupon.value}% OFF`
      : coupon.type === 'flat'
        ? `₹${coupon.value} OFF`
        : coupon.discount || `${coupon.value} OFF`,
  desc: coupon.description || coupon.desc || '',
  minOrder: coupon.minOrderAmount ? `₹${formatDisplayPrice(coupon.minOrderAmount)}` : coupon.minOrder || '',
  expiry: coupon.expiresAt
    ? `Valid till ${new Date(coupon.expiresAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}`
    : coupon.expiry || '',
});

export const mapReview = (review) => ({
  id: getEntityId(review),
  product: review.productTitle || review.product?.title || review.productName || 'Product',
  rating: review.rating ?? 0,
  comment: review.body || review.comment || review.text || '',
  title: review.title || '',
  date: review.createdAt
    ? new Date(review.createdAt).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : review.date || '',
  likes: review.likes ?? review.helpfulCount ?? 0,
  userName: review.userName || review.user?.name || 'Customer',
  isVerified: review.isVerifiedPurchase ?? true,
  images: Array.isArray(review.images) ? review.images : [],
  videos: Array.isArray(review.videos) ? review.videos : [],
  hasImage: Array.isArray(review.images) && review.images.length > 0,
  hasVideo: Array.isArray(review.videos) && review.videos.length > 0,
});

export const mapQuestion = (q) => ({
  id: getEntityId(q),
  product: q.productTitle || q.product?.title || q.productName || 'Product',
  question: q.question || q.text || '',
  answer: q.answer || q.answers?.[0]?.text || null,
  status: q.answer || q.answers?.length ? 'Answered' : 'Pending',
  date: q.createdAt
    ? new Date(q.createdAt).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : q.date || '',
});

export const mapWalletTransaction = (tx) => ({
  id: getEntityId(tx),
  title: tx.description || tx.referenceType || 'Transaction',
  name: tx.description,
  date: tx.createdAt
    ? new Date(tx.createdAt).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : '',
  amount: `${tx.type === 'credit' || tx.amount > 0 ? '+' : '-'} ₹${formatDisplayPrice(Math.abs(tx.amount))}`,
  type: tx.type || (tx.amount >= 0 ? 'credit' : 'debit'),
});

export const mapDealsProducts = (dealsData) => {
  const deals = extractList(dealsData);
  const products = [];

  deals.forEach((deal) => {
    const saleProducts = deal.products || [];
    saleProducts.forEach((sp) => {
      const product = sp.product || sp;
      products.push(
        mapProductForCard({
          ...product,
          price: sp.salePrice ?? product.price,
          label: deal.sale?.title || 'Limited time deal',
        })
      );
    });
  });

  return products;
};

export const mapOffers = (offersData) => {
  const featured = extractList(offersData?.featuredProducts || offersData?.products);
  return featured.map((p) => mapProductForCard(p));
};

export const mapStorefrontSections = (homeData, fallbackSections = {}) => {
  const sections = homeData?.sections || [];
  // Rebuilt on every fetch so a link cleared in Admin doesn't linger from the previous state.
  const result = { ...fallbackSections, sectionLinks: {}, sectionMeta: {} };

  const sectionMap = {
    'trending-this-week': 'trendingThisWeek',
    'todays-special-deals': 'todaysSpecialDeals',
    'top-selection': 'topSelection',
    'brands-in-spotlight': 'brandsSpotlight',
    spotlight: 'brandsSpotlight',
    'best-quality-guaranteed': 'bestQualityGuaranteed',
    'best-quality': 'bestQualityGuaranteed',
    'still-looking': 'stillLooking',
    'keep-shopping': 'keepShopping',
  };

  sections.forEach((section) => {
    const key = sectionMap[section.key];
    if (key) {
      if (section.viewAllLink) result.sectionLinks[key] = section.viewAllLink;
      result.sectionMeta[key] = {
        title: String(section.title || '').trim(),
        originalTitle: String(section.originalTitle || section.title || '').trim(),
        titleMedia: section.titleMedia || null,
      };
    }
    if (!key || !section.products?.length) return;

    const currentLang = localStorage.getItem('user_language') || 'en';

    const mappedProducts = section.products.map((product, index) => {
      const img = getProductImage(product);
      const id = getEntityId(product);
      const link = `/vendor/product-detail`;
      const localizedTitle = (currentLang !== 'en' && (product.translations?.[currentLang]?.title || product.translations?.[currentLang]?.name))
        || product.title
        || product.name
        || section.title;

      if (key === 'stillLooking' || key === 'keepShopping' || key === 'trendingThisWeek' || key === 'todaysSpecialDeals') {
        return {
          id,
          label: localizedTitle,
          name: localizedTitle,
          title: localizedTitle,
          originalTitle: product.title || product.name,
          translations: product.translations || {},
          img,
          price: product.price,
          mrp: product.mrp,
          brand: product.brand,
          link,
          product,
        };
      }

      if (key === 'brandsSpotlight') {
        const discountLabel = product.mrp && product.price && product.mrp > product.price
          ? `${Math.round(((product.mrp - product.price) / product.mrp) * 100)}% OFF`
          : 'SPECIAL';
        return {
          id,
          title: discountLabel,
          sub: localizedTitle,
          name: localizedTitle,
          originalTitle: product.title || product.name,
          translations: product.translations || {},
          brand: product.brand || 'Spotlight',
          img,
          price: product.price,
          mrp: product.mrp,
          link,
          product,
        };
      }

      return {
        id,
        name: localizedTitle,
        title: localizedTitle,
        originalTitle: product.title || product.name,
        translations: product.translations || {},
        tag: section.title || ['Grab Or Gone', 'Best Picks', 'Popular', 'Widest Range'][index % 4],
        img,
        price: product.price,
        mrp: product.mrp,
        brand: product.brand,
        link,
        product,
      };
    });

    result[key] = mappedProducts.length ? mappedProducts : (result[key] || []);
  });

  return result;
};

export const mapHomeBanners = (banners, fallback = []) => {
  if (Array.isArray(banners) && banners.length > 0) {
    return banners.map((b, idx) => ({
      id: b.id || b._id || `banner-${idx}`,
      image: b.imageUrl || b.image || b.mobileImageUrl || '/Gemini_Generated_Image_pxcb6vpxcb6vpxcb.png',
      title: b.title || b.name || 'Mithilakart Special',
      link: b.linkUrl || b.link || b.actionUrl || '',
      aspectRatio: b.aspectRatio || null,
      mobileImageUrl: b.mobileImageUrl || null,
    }));
  }
  if (Array.isArray(fallback) && fallback.length > 0) {
    return fallback;
  }
  return [
    { id: 'g1', image: '/Gemini_Generated_Image_pxcb6vpxcb6vpxcb.png', title: 'Shop More Save More' },
    { id: 'g2', image: '/Gemini_Generated_Image_rhy76srhy76srhy7.png', title: 'Authentic Mithila Artistry' },
    { id: 'g3', image: '/Gemini_Generated_Image_unwuxnunwuxnunwu.png', title: 'Cultural Heritage Collection' },
    { id: 'g4', image: '/Gemini_Generated_Image_xaqtwqxaqtwqxaqt.png', title: 'Special Festival Handicrafts' }
  ];
};

const SHOP_DISPLAY_NAMES = {
  Beauty: 'Beauty & Care',
  Gifting: 'Gifts & Hampers',
  Electronics: 'Smart Gadgets',
  Jewellery: 'Art Jewellery',
  Toys: 'Toys & Games',
  Stationery: 'Office & Books',
  Fashion: 'Trendy Fashion',
  Electrical: 'Electricals',
};

const NAV_CHIP_ICON_KEYS = {
  'You Buy': 'for-you',
  Beauty: 'beauty',
  Gifting: 'gifting',
  Electronics: 'electronics',
  Jewellery: 'jewellery',
  Toys: 'toys',
  Stationery: 'stationery',
  Fashion: 'fashion',
  Electrical: 'electrical',
};

export const mapNavChips = (chips, fallback = []) => {
  const list = extractList(chips);
  if (!list.length) return fallback;

  return list.map((chip) => {
    const raw = chip.rawLabel || chip.label;
    return {
      id: NAV_CHIP_ICON_KEYS[raw] || NAV_CHIP_ICON_KEYS[chip.label] || slugifyLabel(raw || chip.label),
      label: chip.label,
      rawLabel: raw,
      categoryId: chip.categoryId,
      imageUrl: chip.imageUrl,
      iconKey: chip.iconKey || null,
    };
  });
};

const slugifyLabel = (label) =>
  String(label || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

export const mapShopCategoryCards = (categories, lang = 'en') => {
  const list = extractList(categories);
  if (!list.length) return [];

  return list
    .filter((cat) => cat.isActive !== false)
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
    .map((cat, index) => {
      const rawImg = cat.imageUrl || cat.iconUrl || cat.image;
      const img = rawImg ? getImageUrl(rawImg) : '';
      const localizedName = (lang && lang !== 'en' && cat.translations?.[lang]?.name) 
        || (lang && lang !== 'en' ? cat.name : (SHOP_DISPLAY_NAMES[cat.name] || cat.name));
      return {
        id: getEntityId(cat),
        name: localizedName,
        rawName: cat.name,
        img,
        path:
          cat.name === 'Toys'
            ? '/vendor/toys'
            : `/vendor/category-products?category=${encodeURIComponent(cat.name)}`,
        hasImage: Boolean(img) || index < 4,
      };
    });
};

export const mapMithilaCategoryCards = (categories) => {
  const list = extractList(categories);
  // The original seed nests everything under one "Mithila Specialities"
  // wrapper — unwrap it, but also show every other top-level category admin
  // adds to the Mithilak tab (previously only the wrapper's children showed).
  const isWrapper = (cat) => cat.slug === 'mithila-specialities' || (list.length === 1 && cat.children?.length > 0);
  const cards = list.flatMap((cat) => (isWrapper(cat) ? cat.children || [] : [cat]));

  return cards.map((cat) => ({
    id: getEntityId(cat),
    name: cat.name,
    img: getImageUrl(cat.imageUrl || cat.iconUrl || DEFAULT_PRODUCT_IMAGE),
    path: `/vendor/mithilak/category?category=${encodeURIComponent(cat.name)}`,
  }));
};
