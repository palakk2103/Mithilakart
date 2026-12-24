import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowUpDown, Check, PackageSearch, Search, ShoppingCart } from 'lucide-react';
import HeadingWithMedia from '../../../../shared/components/HeadingWithMedia';
import { SORT_OPTIONS } from '../../utils/productListSearch';
import { useTranslation } from 'react-i18next';
import SearchActions from '../../../../shared/components/SearchActions';

/** Header of a "view all" product page: back button, section name, mini cart with its item count. */
export const SectionListHeader = ({ title, media = null, onBack, cartCount = 0, onCart, barClass = '' }) => (
  <div className={`sticky top-0 z-50 ${barClass} text-white px-3 py-2.5 flex items-center gap-3 shadow-md`} data-testid="section-products-header">
    <button type="button" onClick={onBack} aria-label="Back" className="w-10 h-10 rounded-full flex items-center justify-center active:scale-95 hover:bg-white/10 flex-shrink-0">
      <ArrowLeft size={22} />
    </button>
    <h1 className="flex-1 min-w-0 text-[18px] font-black tracking-tight truncate" data-testid="section-products-title">
      <HeadingWithMedia media={media} size="md" iconClassName="text-white">{title}</HeadingWithMedia>
    </h1>
    <button type="button" onClick={onCart} aria-label="Cart" data-testid="list-cart-btn" className="relative w-10 h-10 rounded-full flex items-center justify-center active:scale-95 hover:bg-white/10 flex-shrink-0">
      <ShoppingCart size={21} />
      {cartCount > 0 && (
        <span data-testid="cart-count-badge" className="absolute top-0 right-0 min-w-[17px] h-[17px] px-1 rounded-full bg-red-500 text-white text-[9.5px] font-black flex items-center justify-center border border-white shadow-sm">
          {cartCount > 99 ? '99+' : cartCount}
        </span>
      )}
    </button>
  </div>
);

/**
 * White strip under the header: search box (with a clear "x") and, on its right, the Sort button.
 * Pure UI - the page owns `query` / `sort` (see useProductListTools).
 */
export const ProductListToolbar = ({ query, onQuery, sort, onSort, accent = '#3E5A44', section }) => {
  const { t } = useTranslation();
  const [menuOpen, setMenuOpen] = useState(false);
  // The box is named after the section it searches: "Search Top Deals", "Search Trending Products"…
  const placeholder = t('search.inSection', { section: section || 'Products' });
  const inputRef = useRef(null);
  const sorted = sort && sort !== 'relevance';
  const current = SORT_OPTIONS.find((o) => o.key === sort) || SORT_OPTIONS[0];

  useEffect(() => {
    if (!menuOpen) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setMenuOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menuOpen]);

  return (
    <div className="bg-white border-b border-slate-100 px-3 py-3 relative z-40" data-testid="list-toolbar">
      <div className="flex items-center gap-2">
        <div className="relative flex-1 min-w-0">
          <Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
          <input
            ref={inputRef}
            type="text"
            inputMode="search"
            enterKeyHint="search"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            value={query}
            onChange={(e) => onQuery(e.target.value)}
            placeholder={placeholder}
            aria-label={placeholder}
            data-testid="list-search-input"
            className="w-full h-11 pl-10 pr-[68px] rounded-xl bg-slate-50 border border-slate-200 text-[14px] font-semibold text-slate-800 placeholder:text-slate-400 placeholder:font-medium outline-none focus:bg-white"
            style={{ '--tw-ring-color': accent }}
            onFocus={(e) => { e.currentTarget.style.borderColor = accent; }}
            onBlur={(e) => { e.currentTarget.style.borderColor = ''; }}
          />
          <SearchActions
            value={query}
            onChange={onQuery}
            onClear={() => { onQuery(''); inputRef.current?.focus(); }}
            className="absolute right-1.5 top-1/2 -translate-y-1/2"
          />
        </div>

        <div className="relative flex-shrink-0">
          <button
            type="button"
            data-testid="list-sort-btn"
            aria-haspopup="listbox"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((o) => !o)}
            className="h-11 px-3.5 rounded-xl border flex items-center gap-1.5 text-[13px] font-bold active:scale-95 transition-colors"
            style={sorted ? { borderColor: accent, color: accent, background: `${accent}12` } : { borderColor: '#e2e8f0', color: '#334155', background: '#fff' }}
          >
            <ArrowUpDown size={16} />
            <span>Sort</span>
            {sorted && <span className="w-1.5 h-1.5 rounded-full" style={{ background: accent }} aria-hidden />}
          </button>

          {menuOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setMenuOpen(false)} aria-hidden />
              <div role="listbox" aria-label="Sort by" data-testid="list-sort-menu" className="absolute right-0 top-full mt-2 w-60 z-50 bg-white rounded-2xl border border-slate-100 shadow-[0_12px_32px_rgba(15,23,42,0.18)] py-1.5 overflow-hidden">
                <p className="px-4 pt-1.5 pb-1 text-[10.5px] font-black uppercase tracking-wider text-slate-400">Sort by</p>
                {SORT_OPTIONS.map((o) => {
                  const on = o.key === current.key;
                  return (
                    <button
                      key={o.key}
                      type="button"
                      role="option"
                      aria-selected={on}
                      data-testid={`list-sort-${o.key}`}
                      onClick={() => { onSort(o.key); setMenuOpen(false); }}
                      className="w-full px-4 py-2.5 flex items-center justify-between gap-2 text-left text-[13.5px] hover:bg-slate-50 active:bg-slate-100"
                      style={on ? { color: accent, fontWeight: 800 } : { color: '#334155', fontWeight: 600 }}
                    >
                      <span>{o.label}</span>
                      {on && <Check size={16} strokeWidth={3} />}
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

/** Shown when a search / list has nothing to display. */
export const NoProductMatch = ({ query, onClear, empty = 'No products here yet.' }) => (
  <div className="col-span-full flex flex-col items-center text-center py-16 px-6 text-slate-500" data-testid="list-no-match">
    <PackageSearch size={42} className="text-slate-300" />
    {query ? (
      <>
        <p className="mt-3 text-[15px] font-bold text-slate-700">No products match "{query.trim()}"</p>
        <p className="mt-1 text-[12.5px]">Check the spelling or try fewer words.</p>
        <button type="button" onClick={onClear} className="mt-4 h-10 px-5 rounded-full bg-slate-900 text-white text-[12.5px] font-bold active:scale-95">Clear search</button>
      </>
    ) : (
      <p className="mt-3 text-[14px] font-bold text-slate-600">{empty}</p>
    )}
  </div>
);
