import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { getImageUrl, handleImageError } from '../../../../../shared/utils/imageUtils';
import { getCategoryListingBanners } from '../../../services/storefrontApi';

const AUTOPLAY_MS = 4500;

/**
 * Banner strip for a category listing page (Mithilak sidebar page): 16:9 banners, rounded like the old
 * "Fresh & Premium Products" label. Phone: one banner at a time with dots. Tablet/desktop: 2-3 banners side by
 * side, the rest slide in (arrows + autoplay + swipe) so every banner stays small and fully visible.
 * Shows ONLY the selected category's own banners (no fallback to the parent); with none, renders nothing.
 */
const ListingBannerSlider = ({ categoryId, onOpen, className = '', accent = null }) => {
  const [state, setState] = useState({ key: null, banners: [] });
  const scroller = useRef(null);
  const paused = useRef(false);
  const [active, setActive] = useState(0);
  const [edges, setEdges] = useState({ left: false, right: false });
  const [pager, setPager] = useState({ pages: 1, page: 0 });
  const key = categoryId ? String(categoryId) : null;

  useEffect(() => {
    if (!key) return undefined;
    let cancelled = false;
    (async () => {
      const list = await getCategoryListingBanners(categoryId).catch(() => []);
      if (!cancelled) { setState({ key, banners: Array.isArray(list) ? list : [] }); setActive(0); }
    })();
    return () => { cancelled = true; };
  }, [key, categoryId]);

  const banners = state.key === key ? state.banners : [];
  const count = banners.length;

  const isWide = () => typeof window !== 'undefined' && window.matchMedia('(min-width: 768px)').matches;

  const goTo = useCallback((i) => {
    const el = scroller.current;
    if (el) el.scrollTo({ left: i * el.clientWidth, behavior: 'smooth' });
  }, []);

  const measure = useCallback(() => {
    const el = scroller.current;
    if (!el || !el.clientWidth) return;
    setActive(Math.round(el.scrollLeft / el.clientWidth));
    const left = el.scrollLeft > 4;
    const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
    setEdges((e) => (e.left === left && e.right === right ? e : { left, right }));
    const max = el.scrollWidth - el.clientWidth;
    const pages = max > 4 ? Math.max(2, Math.ceil(el.scrollWidth / el.clientWidth - 0.05)) : 1;
    const page = pages > 1 ? Math.round((el.scrollLeft / max) * (pages - 1)) : 0;
    setPager((p) => (p.pages === pages && p.page === page ? p : { pages, page }));
  }, []);

  const goToPage = useCallback((p) => {
    const el = scroller.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    const pages = Math.max(2, Math.ceil(el.scrollWidth / el.clientWidth - 0.05));
    el.scrollTo({ left: (p / (pages - 1)) * max, behavior: 'smooth' });
  }, []);

  // one card + gap on tablet/desktop
  const nudge = useCallback((dir) => {
    const el = scroller.current;
    const card = el && el.firstElementChild;
    if (!card) return;
    el.scrollBy({ left: dir * (card.getBoundingClientRect().width + 12), behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const el = scroller.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    measure();
    return () => ro.disconnect();
  }, [count, measure]);

  useEffect(() => {
    if (count < 2) return undefined;
    const timer = setInterval(() => {
      if (paused.current || document.hidden) return;
      const el = scroller.current;
      if (!el) return;
      if (isWide()) {
        if (el.scrollWidth <= el.clientWidth + 4) return;
        if (el.scrollLeft + el.clientWidth >= el.scrollWidth - 4) el.scrollTo({ left: 0, behavior: 'smooth' });
        else nudge(1);
      } else {
        goTo((active + 1) % count);
      }
    }, AUTOPLAY_MS);
    return () => clearInterval(timer);
  }, [count, active, goTo, nudge]);

  if (!count) return null;

  return (
    <section
      data-testid="listing-banners"
      aria-label="Promotions"
      className={`relative ${className}`}
      onMouseEnter={() => { paused.current = true; }}
      onMouseLeave={() => { paused.current = false; }}
      onTouchStart={() => { paused.current = true; }}
      onTouchEnd={() => { setTimeout(() => { paused.current = false; }, 6000); }}
    >
      <div ref={scroller} onScroll={measure} className="flex md:gap-3 overflow-x-auto no-scrollbar snap-x snap-mandatory rounded-xl" style={{ WebkitOverflowScrolling: 'touch' }}>
        {banners.map((b, i) => {
          const clickable = Boolean(b.linkUrl);
          return (
            <div
              key={b.id || i}
              data-testid="listing-banner"
              role={clickable ? 'link' : undefined}
              onClick={() => clickable && onOpen?.(b.linkUrl)}
              className={`relative w-full md:w-[calc((100%-0.75rem)/2)] lg:w-[calc((100%-1.5rem)/3)] flex-shrink-0 snap-center md:snap-start aspect-[16/9] overflow-hidden rounded-xl bg-slate-100 ${clickable ? 'cursor-pointer' : ''}`}
            >
              <img
                src={getImageUrl(b.mobileImageUrl || b.imageUrl)}
                alt={b.title || ''}
                className="w-full h-full object-cover"
                loading={i === 0 ? 'eager' : 'lazy'}
                decoding="async"
                draggable={false}
                onError={handleImageError}
              />
            </div>
          );
        })}
      </div>
      {edges.left && (
        <button type="button" aria-label="Previous banners" data-testid="listing-banner-prev" onClick={() => nudge(-1)}
          className="hidden md:flex absolute left-2 top-[calc(50%-0.75rem)] -translate-y-1/2 h-9 w-9 items-center justify-center rounded-full bg-white/95 text-slate-800 shadow-md hover:bg-white">
          <ChevronLeft size={20} />
        </button>
      )}
      {edges.right && (
        <button type="button" aria-label="Next banners" data-testid="listing-banner-next" onClick={() => nudge(1)}
          className="hidden md:flex absolute right-2 top-[calc(50%-0.75rem)] -translate-y-1/2 h-9 w-9 items-center justify-center rounded-full bg-white/95 text-slate-800 shadow-md hover:bg-white">
          <ChevronRight size={20} />
        </button>
      )}
      {pager.pages > 1 && (
        <div className="hidden md:flex justify-center gap-1.5 mt-1.5" data-testid="listing-banner-pages">
          {Array.from({ length: pager.pages }, (_, p) => (
            <button
              key={p}
              type="button"
              aria-label={`Page ${p + 1}`}
              onClick={() => goToPage(p)}
              style={p === pager.page && accent ? { backgroundColor: accent } : undefined}
              className={`h-1.5 rounded-full transition-all duration-300 ${p === pager.page ? `w-4 ${accent ? '' : 'bg-[color:var(--ml-primary,#207C8A)]'}` : 'w-1.5 bg-slate-300'}`}
            />
          ))}
        </div>
      )}
      {count > 1 && (
        <div className="flex md:hidden justify-center gap-1.5 mt-1.5" data-testid="listing-banner-dots">
          {banners.map((b, i) => (
            <button
              key={b.id || i}
              type="button"
              aria-label={`Banner ${i + 1}`}
              onClick={() => goTo(i)}
              style={i === active && accent ? { backgroundColor: accent } : undefined}
              className={`h-1.5 rounded-full transition-all duration-300 ${i === active ? `w-4 ${accent ? '' : 'bg-(--ml-primary,#207C8A)'}` : 'w-1.5 bg-slate-300'}`}
            />
          ))}
        </div>
      )}
    </section>
  );
};

export default ListingBannerSlider;
