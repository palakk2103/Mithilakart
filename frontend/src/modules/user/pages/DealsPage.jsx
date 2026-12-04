import MithilaProductCard from '../components/common/MithilaProductCard';
import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Search, Camera, Mic, Scan, Plus, ChevronDown, ShoppingBag } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import useAccountStore from '../../../store/useAccountStore';
import useVendorStore from '../../../store/useVendorStore';
import SearchInput from '../../../shared/components/SearchInput';
import { getDeals } from '../services/userApi';
import { extractList, mapDealsProducts } from '../utils/mappers';
import { addProductToCart } from '../utils/cartUtils';
import { useTranslation } from 'react-i18next';
import useTabTheme from '../../../shared/hooks/useTabTheme';

const DealsPage = () => {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const { primaryHex } = useTabTheme();
  const searchParams = new URLSearchParams(location.search);
  const dealSection = location.state?.section || searchParams.get('section') || 'special-deals';
  const isBestOffers = dealSection === 'best-offers';
  const sectionTitle = location.state?.title || (isBestOffers ? t('auto.todaySBestOffers', "Today's Best Offers") : t('home.todaysSpecialDeals', "Today's Special Deals"));
  const { isDarkMode } = useAccountStore();
  const { homeSections } = useVendorStore();
  
  const [products, setProducts] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;

    const mapRawDeals = (rawDeals) => rawDeals.map((d) => {
      const p = d.product || {};
      const price = Number(d.product?.price ?? d.price ?? p.price ?? 0);
      const mrp = Number(d.product?.mrp ?? d.oldPrice ?? d.mrp ?? p.mrp ?? (price ? Math.round(price * 1.35) : 0));
      const discount = d.product?.discount || d.discount || p.discount || (mrp > price ? `${Math.round(((mrp - price) / mrp) * 100)}% OFF` : 'DEAL');
      return {
        id: d.id || d.productId || p._id || p.id,
        productId: d.productId || p._id || p.id || d.id,
        name: d.title || d.name || p.title || p.name || 'Special Deal Product',
        title: d.title || d.name || p.title || p.name || 'Special Deal Product',
        price,
        mrp,
        oldPrice: mrp,
        image: d.img || d.image || p.image || 'https://via.placeholder.com/300',
        img: d.img || d.image || p.image || 'https://via.placeholder.com/300',
        brand: d.product?.brand || d.brand || p.brand || 'MITHILAKART',
        discount,
        rating: d.product?.rating || d.rating || p.rating || 4.7,
        reviewCount: d.product?.reviewCount || d.reviewCount || p.reviewCount || 24,
        label: isBestOffers ? 'Best Offer' : 'Special Deal',
        product: p && Object.keys(p).length > 0 ? p : d,
      };
    });

    const load = async () => {
      setLoading(true);
      setError(null);
      let mapped = [];
      if (isBestOffers && Array.isArray(location.state?.deals) && location.state.deals.length > 0) {
        mapped = mapRawDeals(location.state.deals);
      } else {
        try {
          const data = await getDeals();
          mapped = mapDealsProducts(data);
        } catch (err) {
          console.warn('getDeals API failed:', err);
        }
        if (isBestOffers && mapped.length > 0) {
          mapped = [...mapped].sort((a, b) => {
            const pctA = a.oldPrice > a.price ? (a.oldPrice - a.price) / a.oldPrice : 0;
            const pctB = b.oldPrice > b.price ? (b.oldPrice - b.price) / b.oldPrice : 0;
            return pctB - pctA;
          });
        }
        if (!mapped || mapped.length === 0) {
          const rawDeals = location.state?.deals || homeSections?.todaysSpecialDeals || homeSections?.brandsSpotlight || [];
          if (rawDeals.length > 0) mapped = mapRawDeals(rawDeals);
        }
      }

      if (!cancelled) {
        setProducts(mapped);
        setLoading(false);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [sectionTitle, isBestOffers, location.state, homeSections]);

  const handleAddToCart = async (product, e) => {
    e.stopPropagation();
    try {
      await addProductToCart(product);
      toast.success(t('auto.addedToCart'));
    } catch (err) {
      if (err?.code !== 'LOGIN_REQUIRED') toast.error(err?.message || t('auto.couldNotAddToCart'));
    }
  };

  const filteredProducts = products.filter((p) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      (p.name || p.title || '').toLowerCase().includes(q) ||
      (p.brand || '').toLowerCase().includes(q)
    );
  });

  return (
    <motion.div 
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      className="min-h-screen pb-20 transition-colors duration-500 bg-[#f8f9fa] text-slate-900"
    >
      {/* Premium Adaptive Header */}
      <div className={`sticky top-0 z-50 backdrop-blur-md border-b p-3 transition-all ${isDarkMode ? 'bg-black/90 border-[var(--color-gold)]/20' : 'bg-white/90 border-gray-200 shadow-sm'}`}>
        <div className="flex items-center gap-3">
          <button onClick={() => navigate(-1)} className={isDarkMode ? 'text-[var(--color-gold)]' : 'text-slate-800'}>
            <ArrowLeft size={24} />
          </button>
          <div className="flex-1">
            <SearchInput
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onClear={() => setSearchQuery('')}
              placeholder={t('auto.searchItemsBrandsCategories')}
              className="rounded-full shadow-xs"
              rightElement={
                <div className="flex items-center gap-2.5 text-slate-500">
                  <Camera 
                    size={17} 
                    className="cursor-pointer hover:text-slate-800 transition-colors" 
                    onClick={() => {
                      toast.loading("Analyzing image search...", { id: "deals-img" });
                      setTimeout(() => {
                        toast.dismiss("deals-img");
                        toast.success(t('auto.imageSearchCompleted'));
                        navigate('/search?q=Handicraft');
                      }, 1500);
                    }}
                  />
                  <Mic size={17} className="cursor-pointer hover:text-slate-800 transition-colors" />
                  <Scan 
                    size={17} 
                    className="cursor-pointer hover:text-slate-800 transition-colors"
                    onClick={() => {
                      toast.loading("Simulating barcode scanner...", { id: "deals-scan" });
                      setTimeout(() => {
                        toast.dismiss("deals-scan");
                        toast.success(t('auto.barcodeRecognizedSuccessfully'));
                        navigate('/search?q=Painting');
                      }, 1500);
                    }}
                  />
                </div>
              }
            />
          </div>
        </div>

        {/* Adaptive Page Title */}
        <div className="mt-3 px-1 flex items-center justify-between">
          <div>
            <h1 className={`text-base md:text-lg font-black uppercase tracking-[1px] ${isDarkMode ? 'text-[var(--color-gold)]' : 'text-slate-900'}`}>{sectionTitle}</h1>
            <div className="w-10 h-1 mt-1 rounded-full shadow-sm" style={isDarkMode ? { backgroundColor: 'var(--color-gold)' } : { backgroundColor: primaryHex }}></div>
          </div>
          <span className="text-xs font-bold text-slate-500">
            {t('common.dealsAvailable', { count: filteredProducts.length })}
          </span>
        </div>
      </div>

      {/* Loading Skeleton */}
      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 p-3">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
            <div key={n} className="h-64 bg-white border border-gray-100 rounded-2xl p-3 animate-pulse flex flex-col justify-between">
              <div className="aspect-square bg-gray-100 rounded-xl" />
              <div className="space-y-2 mt-2">
                <div className="h-3 bg-gray-100 rounded w-3/4" />
                <div className="h-3 bg-gray-100 rounded w-1/2" />
              </div>
            </div>
          ))}
        </div>
      ) : filteredProducts.length > 0 ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 md:gap-4 p-3 md:p-4 max-w-[1600px] mx-auto">
          {filteredProducts.map((product) => (
            <MithilaProductCard
              key={product.id}
              product={product.product || product}
              title={product.name}
              image={product.image}
              onOpen={() => navigate('/vendor/product-detail', { state: { product: product.product || product, productId: product.id } })}
              onAddToCart={handleAddToCart}
            />
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-20 px-4 text-center">
          <div className="w-16 h-16 rounded-full bg-emerald-50 text-[#3E5A44] flex items-center justify-center mb-3 shadow-inner">
            <ShoppingBag size={28} />
          </div>
          <h3 className="text-base font-bold text-slate-800">{t('auto.noDealsMatchYourSearch')}</h3>
          <p className="text-xs text-slate-500 mt-1 max-w-xs">{t('auto.tryDifferentKeywordsOrBrowse')}</p>
          <button
            onClick={() => { setSearchQuery(''); navigate('/'); }}
            className="mt-4 px-5 py-2 bg-[#3E5A44] text-white text-xs font-bold rounded-xl active:scale-95 transition-transform shadow-sm"
          >
            {t('auto.continueShopping')}
          </button>
        </div>
      )}
    </motion.div>
  );
};

export default DealsPage;

