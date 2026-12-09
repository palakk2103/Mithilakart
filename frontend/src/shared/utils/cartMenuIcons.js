import {
  Heart, RefreshCw, Bookmark, Gift, Trash2, Tag, TrendingDown, Bell, Share2, Download, HelpCircle, FileText,
  ShoppingBag, LogOut, ShoppingCart, Star, Truck, Percent, Wallet, CreditCard, Clock, MapPin, Phone, Mail, Info,
  ShieldCheck, Package, ReceiptText, List, Home, User, Settings, Sparkles, ThumbsUp,
} from 'lucide-react';

/**
 * Icons an admin can pick for a cart-menu row. The keys are what gets saved
 * (they match ICON_KEYS in backend/src/constants/cartMenu.js).
 */
export const CART_MENU_ICONS = {
  heart: Heart,
  refresh: RefreshCw,
  bookmark: Bookmark,
  gift: Gift,
  trash: Trash2,
  tag: Tag,
  trending_down: TrendingDown,
  bell: Bell,
  share: Share2,
  download: Download,
  help: HelpCircle,
  file_text: FileText,
  shopping_bag: ShoppingBag,
  log_out: LogOut,
  shopping_cart: ShoppingCart,
  star: Star,
  truck: Truck,
  percent: Percent,
  wallet: Wallet,
  credit_card: CreditCard,
  clock: Clock,
  map_pin: MapPin,
  phone: Phone,
  mail: Mail,
  info: Info,
  shield: ShieldCheck,
  package: Package,
  receipt: ReceiptText,
  list: List,
  home: Home,
  user: User,
  settings: Settings,
  sparkles: Sparkles,
  thumbs_up: ThumbsUp,
};

export const CART_MENU_ICON_KEYS = Object.keys(CART_MENU_ICONS);

export const cartMenuIcon = (key, fallback = Info) => CART_MENU_ICONS[key] || fallback;
