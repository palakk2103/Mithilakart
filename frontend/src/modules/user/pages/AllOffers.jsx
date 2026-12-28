import React, { useState, useEffect } from 'react';
import { ShieldCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { getOffers } from '../services/userApi';
import { mapOffers } from '../utils/mappers';
import useCartCount from '../../../shared/hooks/useCartCount';
import useTabTheme from '../../../shared/hooks/useTabTheme';
import useProductListTools, { SECTION_LOOK } from '../utils/productListSearch';
import { SectionListHeader, ProductListToolbar, NoProductMatch } from '../components/common/ProductListTools';
import PriceTag from '../components/common/PriceTag';
import OfferBadge from '../components/common/OfferBadge';
import PageBanners from '../components/vendor/landing/PageBanners';

const AllOffers = () => {
  const navigate = useNavigate();
  const cartCount = useCartCount();
  const theme = useTabTheme();
  const look = SECTION_LOOK[theme.activeFlow] || SECTION_LOOK.mithilakart;
  const [offers, setOffers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const data = await getOffers();
        if (!cancelled) {
          setOffers(mapOffers(data));
        }
      } catch (err) {
        if (!cancelled) setError(err.message || 'Failed to load offers');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, []);

  // Search / sort only look at the offers shown on this page.
  const tools = useProductListTools(offers);
  const filteredOffers = tools.filtered;

  return (
    <div className={`${look.page} min-h-screen pb-24 font-sans text-slate-805`}>
      <SectionListHeader
        title="All Offers"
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
        section="All Offers"
      />

      <PageBanners page="all_offers" className="px-3 pt-3" />
      {/* Results Header */}
      <div className="px-5 py-4 bg-white/70 backdrop-blur-md border-b border-slate-100/50 shadow-2xs">
        <h2 className="text-[13px] text-slate-800 font-black uppercase tracking-wider">
          Top Selection <span className="text-slate-400 font-bold ml-1" data-testid="offers-count">({tools.isSearching ? `${filteredOffers.length} of ${offers.length}` : filteredOffers.length} Products)</span>
        </h2>
      </div>

      {/* Products Grid - Premium Floating Cards */}
      <div className="grid grid-cols-2 gap-4 p-4">
        {loading ? (
          <p className="text-sm text-slate-500 col-span-2 text-center py-8">Loading offers...</p>
        ) : error ? (
          <p className="text-sm text-red-600 col-span-2 text-center py-8">{error}</p>
        ) : !filteredOffers.length ? (
          <div className="col-span-2"><NoProductMatch query={tools.query} onClear={() => tools.setQuery('')} empty="No offers right now." /></div>
        ) : (
          filteredOffers.map((offer) => (
          <div 
            key={offer.id} 
            className="bg-white rounded-[24px] p-3 border border-slate-100 shadow-[0_4px_16px_rgba(0,0,0,0.01)] flex flex-col items-center justify-between active:scale-[0.98] transition-all cursor-pointer group hover:shadow-xs"
            onClick={() => navigate('/vendor/product-detail', { state: { product: offer } })}
          >
            <div className="relative aspect-square bg-slate-50 border border-slate-100 rounded-xl overflow-hidden p-2 flex items-center justify-center w-full mb-3">
              <OfferBadge price={offer.price} mrp={offer.oldPrice} className="absolute top-1.5 left-1.5 z-10 text-[9.5px] px-1.5 py-[3px]" />
              <img 
                src={offer.image || offer.img} 
                alt={offer.title || offer.name} 
                className="max-h-full max-w-full object-contain group-hover:scale-105 transition-transform duration-500" 
              />
            </div>
            <div className="text-center w-full space-y-1">
              <h3 className="text-[11.5px] font-black text-slate-800 line-clamp-1 leading-tight uppercase tracking-tight">{offer.title || offer.name}</h3>
              <div className="text-[9px] font-black text-[color:var(--mk-dark,#3E5A44)] bg-emerald-50 px-2 py-0.5 rounded-full w-fit mx-auto mt-0.5">
                {offer.brand || 'Special Offer'}
              </div>
              <div className="flex justify-center pt-1.5"><PriceTag price={offer.price} mrp={offer.oldPrice} size="xs" /></div>
            </div>
          </div>
          ))
        )}
      </div>

      {/* Trust Badges Footer */}
      <div className="mt-8 px-6 py-6 flex flex-col items-center gap-3 text-slate-400/80">
        <div className="flex items-center gap-2">
          <ShieldCheck size={18} className="text-[color:var(--mk-dark,#3E5A44)]/70" />
          <span className="text-[11px] font-black uppercase tracking-wider">100% Authentic Products</span>
        </div>
        <p className="text-[10px] text-center leading-relaxed font-bold">
          Mithilakart Trust. Verified Sellers. Easy Returns.
        </p>
      </div>
    </div>
  );
};

export default AllOffers;
