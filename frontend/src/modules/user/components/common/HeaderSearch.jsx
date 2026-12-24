import { useCallback, useRef, useState } from 'react';
import { ArrowLeft, Search } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import SearchActions from '../../../../shared/components/SearchActions';
import InfiniteScrollSentinel from '../../../../shared/components/InfiniteScrollSentinel';
import useInfiniteProducts from '../../../../shared/hooks/useInfiniteProducts';
import { searchProducts } from '../../services/catalogApi';
import { extractList, mapProductForCard } from '../../utils/mappers';
import { NoProductMatch } from './ProductListTools';
import ProductCard from './ProductCard';

/**
 * Search inside a category page: the header's heading turns into a search box and the results
 * appear on the same page, limited to what that heading names (a section or one category).
 */

/** Replaces the heading: back (closes the search), the box, clear "x" and voice. */
export const HeaderSearchBar = ({ search, section }) => {
  const { t } = useTranslation();
  const inputRef = useRef(null);
  const placeholder = t('search.inSection', { section });

  return (
    <div className="flex items-center gap-2 w-full min-w-0" data-testid="header-search">
      <button type="button" onClick={search.closeSearch} aria-label="Close search" data-testid="header-search-close" className="p-1 flex-shrink-0 text-white active:scale-95 transition-transform">
        <ArrowLeft size={22} strokeWidth={2.5} />
      </button>
      <div className="relative flex-1 min-w-0">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
        <input
          ref={inputRef}
          type="text"
          inputMode="search"
          enterKeyHint="search"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          autoFocus={search.focusOnOpen}
          value={search.query}
          onChange={(e) => search.setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur();
            if (e.key === 'Escape') search.closeSearch();
          }}
          placeholder={placeholder}
          aria-label={placeholder}
          data-testid="header-search-input"
          className="w-full h-10 pl-9 pr-[68px] rounded-full bg-white border-0 text-[15px] font-semibold text-slate-800 placeholder:text-slate-400 placeholder:font-medium outline-none text-ellipsis"
        />
        <SearchActions
          value={search.query}
          onChange={search.setQuery}
          onClear={() => { search.setQuery(''); inputRef.current?.focus(); }}
          className="absolute right-1.5 top-1/2 -translate-y-1/2"
        />
      </div>
    </div>
  );
};

const ResultsList = ({ term, marketplaceTab, categoryId, onClear }) => {
  const [total, setTotal] = useState(null);
  const fetchPage = useCallback(async (page, limit) => {
    const res = await searchProducts({ q: term, marketplaceTab, page, limit, ...(categoryId ? { categoryId } : {}) });
    const list = extractList(res?.data ?? res);
    const meta = res?.meta ?? res?.data?.meta;
    if (page === 1) setTotal(meta?.total ?? list.length);
    return {
      items: list.map((p) => mapProductForCard(p)),
      hasMore: meta ? Boolean(meta.hasMore ?? (meta.page < meta.totalPages)) : list.length >= limit,
    };
  }, [term, marketplaceTab, categoryId]);

  const { items, loading, loadingMore, error, hasMore, loadMore, retry } = useInfiniteProducts(
    fetchPage,
    [term, marketplaceTab, categoryId],
    { limit: 24 }
  );

  if (loading) {
    return <p className="text-center text-[13px] font-bold text-slate-400 py-10" aria-busy>Searching…</p>;
  }
  if (error && items.length === 0) {
    return (
      <div className="py-14 text-center">
        <p className="text-[14px] font-semibold text-slate-700">Couldn&apos;t search right now</p>
        <button type="button" onClick={retry} className="mt-3 px-5 h-10 rounded-full bg-slate-900 text-white text-[13px] font-bold">Try again</button>
      </div>
    );
  }
  if (items.length === 0) return <NoProductMatch query={term} onClear={onClear} />;

  return (
    <>
      <p className="text-[12px] font-bold text-slate-500 mb-2" data-testid="header-search-count">
        {total ?? items.length} {(total ?? items.length) === 1 ? 'result' : 'results'} for &quot;{term}&quot;
      </p>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {items.map((product) => <ProductCard key={product.listingId || product.id} product={product} />)}
      </div>
      <InfiniteScrollSentinel
        onVisible={loadMore}
        disabled={!hasMore}
        loadingMore={loadingMore}
        error={error}
        onRetry={retry}
        watch={items.length}
      />
    </>
  );
};

/**
 * Renders nothing until something is typed. `className` places it over (or instead of) the page content.
 * `ready` = false while the page does not yet know its category, so a wider search never flashes first.
 */
export const HeaderSearchResults = ({ search, marketplaceTab, categoryId, ready = true, className = '' }) => {
  if (!search.term) return null;
  return (
    <div className={`bg-white p-3 pb-24 ${className}`} data-testid="header-search-results">
      {ready
        ? <ResultsList term={search.term} marketplaceTab={marketplaceTab} categoryId={categoryId || undefined} onClear={() => search.setQuery('')} />
        : <p className="text-center text-[13px] font-bold text-slate-400 py-10" aria-busy>Searching…</p>}
    </div>
  );
};
