import React from 'react';
import { useSearchParams } from 'react-router-dom';
import HomeBannersPanel from './HomeBannersPanel';
import CategoryBannersPanel from './CategoryBannersPanel';
import ListingBannerManager from './ListingBannerManager';

// One place for every storefront banner. Each section is its own panel; the
// banners themselves all live in the same collection, so nothing else changes.
const SECTIONS = [
  { id: 'home', label: 'Landing Pages', hint: 'Home, cart, wishlist, checkout and every other page of each tab', Panel: HomeBannersPanel },
  { id: 'category', label: 'Category Page', hint: 'Banner slider on a main-category page', Panel: CategoryBannersPanel },
  { id: 'listing', label: 'Sub-category Page', hint: 'Banner on a sub-category / child-category page (all four tabs)', Panel: ListingBannerManager },
];

const BannerManager = () => {
  const [params, setParams] = useSearchParams();
  const active = SECTIONS.find((s) => s.id === params.get('section')) || SECTIONS[0];
  const { Panel } = active;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black text-slate-900 uppercase tracking-tight">Banner Manager</h1>
        <p className="text-[11px] text-slate-400 font-bold uppercase tracking-widest mt-1">All storefront banners in one place — live after save</p>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-4" data-testid="banner-sections">
        {SECTIONS.map((s) => (
          <button
            key={s.id}
            type="button"
            data-testid={`banner-section-${s.id}`}
            title={s.hint}
            onClick={() => setParams(s.id === 'home' ? {} : { section: s.id }, { replace: true })}
            className={`px-5 py-2.5 rounded-xl text-[11px] font-black uppercase tracking-widest border-2 transition-all ${
              active.id === s.id ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-500 border-slate-200 hover:border-slate-400'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      <Panel key={active.id} />
    </div>
  );
};

export default BannerManager;
