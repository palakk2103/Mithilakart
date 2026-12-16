import {
  FaWandMagicSparkles,
  FaFire,
  FaFireFlameCurved,
  FaStar,
  FaTag,
  FaTags,
  FaHeart,
  FaCrown,
  FaPercent,
  FaBoxOpen,
  FaCalendarDays,
  FaAward,
  FaArrowTrendUp,
  FaSun,
  FaMoon,
  FaLeaf,
  FaTrophy,
  FaBell,
  FaTableCellsLarge,
  FaCircleCheck,
  FaCompass,
  FaCertificate,
  FaTruckFast,
  FaThumbsUp,
  FaCartShopping,
  FaMedal,
  FaOm,
  FaHandsPraying,
  FaRing,
  FaRibbon,
  FaCakeCandles,
} from 'react-icons/fa6';
import { HEADER_CHIP_ICON_OPTIONS } from './headerChipIcons';

// Curated icon allowlist for admin-editable headings and sub-headings.
// Keys must match backend/src/constants/headingMedia.js HEADING_ICON_KEYS.
const EXTRA_HEADING_ICON_OPTIONS = [
  { key: 'sparkles', label: 'Sparkles', Icon: FaWandMagicSparkles, keywords: ['magic', 'new', 'featured', 'special', 'package'] },
  { key: 'fire', label: 'Trending / Fire', Icon: FaFire, keywords: ['hot', 'trending', 'deal', 'popular'] },
  { key: 'flame', label: 'Flame / Diya', Icon: FaFireFlameCurved, keywords: ['diya', 'pooja', 'puja', 'ritual', 'lamp'] },
  { key: 'star', label: 'Star', Icon: FaStar, keywords: ['best', 'top', 'rating', 'featured'] },
  { key: 'tag', label: 'Tag', Icon: FaTag, keywords: ['offer', 'sale', 'price', 'discount'] },
  { key: 'tags', label: 'Tags', Icon: FaTags, keywords: ['offers', 'deals', 'category'] },
  { key: 'heart', label: 'Heart', Icon: FaHeart, keywords: ['love', 'favourite', 'wishlist', 'vivah', 'wedding'] },
  { key: 'crown', label: 'Crown', Icon: FaCrown, keywords: ['premium', 'royal', 'top', 'luxury'] },
  { key: 'percent', label: 'Discount %', Icon: FaPercent, keywords: ['sale', 'offer', 'deal', 'off'] },
  { key: 'package', label: 'Package Box', Icon: FaBoxOpen, keywords: ['bundle', 'combo', 'hamper', 'box'] },
  { key: 'calendar', label: 'Calendar', Icon: FaCalendarDays, keywords: ['festival', 'event', 'date', 'season'] },
  { key: 'award', label: 'Award', Icon: FaAward, keywords: ['quality', 'best', 'certified', 'gi'] },
  { key: 'trend', label: 'Trending Up', Icon: FaArrowTrendUp, keywords: ['growth', 'popular', 'trending', 'bestseller'] },
  { key: 'sun', label: 'Sun', Icon: FaSun, keywords: ['fresh', 'morning', 'bright', 'summer'] },
  { key: 'moon', label: 'Moon', Icon: FaMoon, keywords: ['night', 'festival', 'eid', 'evening'] },
  { key: 'leaf', label: 'Leaf / Organic', Icon: FaLeaf, keywords: ['fresh', 'natural', 'organic', 'eco'] },
  { key: 'trophy', label: 'Trophy', Icon: FaTrophy, keywords: ['winner', 'best', 'top', 'bestseller'] },
  { key: 'bell', label: 'Bell', Icon: FaBell, keywords: ['pooja', 'temple', 'alert', 'new'] },
  { key: 'grid', label: 'Categories Grid', Icon: FaTableCellsLarge, keywords: ['category', 'subcategory', 'browse', 'all'] },
  { key: 'check', label: 'Verified', Icon: FaCircleCheck, keywords: ['trusted', 'authentic', 'certified', 'quality'] },
  { key: 'compass', label: 'Explore', Icon: FaCompass, keywords: ['discover', 'browse', 'guide'] },
  { key: 'certificate', label: 'Certified', Icon: FaCertificate, keywords: ['gi', 'authentic', 'verified', 'badge'] },
  { key: 'truck', label: 'Fast Delivery', Icon: FaTruckFast, keywords: ['shipping', 'express', 'quick', 'delivery'] },
  { key: 'thumbsUp', label: 'Recommended', Icon: FaThumbsUp, keywords: ['popular', 'liked', 'choice'] },
  { key: 'cart', label: 'Shopping Cart', Icon: FaCartShopping, keywords: ['shop', 'buy', 'store', 'category'] },
  { key: 'medal', label: 'Medal', Icon: FaMedal, keywords: ['quality', 'top', 'premium'] },
  { key: 'om', label: 'Om', Icon: FaOm, keywords: ['pooja', 'puja', 'purohit', 'ritual', 'spiritual'] },
  { key: 'prayer', label: 'Namaste / Ritual', Icon: FaHandsPraying, keywords: ['purohit', 'puja', 'sanskar', 'ritual', 'blessing'] },
  { key: 'ring', label: 'Ring / Vivah', Icon: FaRing, keywords: ['wedding', 'vivah', 'marriage', 'bridal'] },
  { key: 'ribbon', label: 'Ribbon / Gift', Icon: FaRibbon, keywords: ['bhaar', 'gift', 'hamper', 'festive'] },
  { key: 'celebration', label: 'Celebration', Icon: FaCakeCandles, keywords: ['festival', 'party', 'wedding', 'occasion'] },
];

// Put heading-friendly icons first, followed by the existing curated icon set (reused read-only).
const seenKeys = new Set();
export const HEADING_ICON_OPTIONS = [...EXTRA_HEADING_ICON_OPTIONS, ...HEADER_CHIP_ICON_OPTIONS].filter((opt) => {
  if (seenKeys.has(opt.key)) return false;
  seenKeys.add(opt.key);
  return true;
});

export const HEADING_ICON_MAP = HEADING_ICON_OPTIONS.reduce((acc, opt) => {
  acc[opt.key] = opt.Icon;
  return acc;
}, {});

export const getHeadingIcon = (iconKey) => HEADING_ICON_MAP[iconKey] || null;

export const HEADING_EMOJI_PRESETS = [
  '✨', '🛍️', '🔥', '🎁', '🪔', '🙏', '💐', '🎊',
  '💍', '⭐', '🏆', '💯', '🛒', '📦', '🌺', '🌿',
  '🎨', '👑', '⚡', '❤️', '🏷️', '🆕', '✅', '🎉',
];

