import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { getImageUrl, handleImageError } from '../../../../../shared/utils/imageUtils';
import { groupRatio, isPortraitRatio, ratioCss } from '../../../../../shared/utils/bannerRatio';
import BannerStrip from './BannerStrip';

const AUTOPLAY_MS = 4500;
const isWide = () => typeof window !== 'undefined' && window.matchMedia?.('(min-width: 768px)').matches;

/**
 * Amazon-style category banner row of portrait 3:4 cards.
 * Phone: one big card with the neighbours peeking (first card flush left, middle ones centred,
 * last one flush right — plain scroll-snap clamps the ends), dots below, autoplay.
 * Tablet / laptop / desktop: several cards side by side (3 / 4 / 5) like Amazon's banner row, scrolled one
 * card at a time with arrows (shown only when there are more banners than fit).
 * A single banner is shown on its own. Used for Mithilakart + Mithilak category pages.
 */
const PeekBannerCarousel = ({ banners = [], onOpen, accent = '#3E5A44' }) => {
  const scroller = useRef(null);
  const paused = useRef(false);
  const [active, setActive] = useState(0);
  const [edges, setEdges] = useState({ left: false, right: false });
  // Tablet/desktop page dots: only when there are more banners than fit (pages > 1).
  const [pager, setPager] = useState({ pages: 1, page: 0 });
  const count = banners.length;

  const measureEdges = useCallback(() => {
    const el = scroller.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    setEdges({ left: el.scrollLeft > 4, right: max > 4 && el.scrollLeft < max - 4 });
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

  useEffect(() => {
    measureEdges();
    const el = scroller.current;
    const ro = typeof ResizeObserver !== 'undefined' && el ? new ResizeObserver(measureEdges) : null;
    if (ro) ro.observe(el);
    window.addEventListener('resize', measureEdges);
    return () => { ro?.disconnect(); window.removeEventListener('resize', measureEdges); };
  }, [measureEdges, count]);

  const targetLeft = useCallback((i) => {
    const el = scroller.current;
    const card = el?.children[i];
    if (!el || !card) return 0;
    const max = el.scrollWidth - el.clientWidth;
    const left = isWide()
      ? card.offsetLeft - parseFloat(getComputedStyle(el).paddingLeft || '0')
      : card.offsetLeft - (el.clientWidth - card.offsetWidth) / 2;
    return Math.min(Math.max(left, 0), max);
  }, []);

  const goTo = useCallback((i) => {
    scroller.current?.scrollTo({ left: targetLeft(i), behavior: 'smooth' });
  }, [targetLeft]);

  // One card at a time on wide screens.
  const nudge = useCallback((dir) => {
    const el = scroller.current;
    const card = el?.children[0];
    if (!el || !card) return;
    const gap = parseFloat(getComputedStyle(el).columnGap || '12') || 12;
    el.scrollBy({ left: dir * (card.offsetWidth + gap), behavior: 'smooth' });
  }, []);

  // Phone: the "current" dot is the card whose centre is nearest the viewport centre (edges clamp).
  const onScroll = useCallback(() => {
    const el = scroller.current;
    if (!el) return;
    measureEdges();
    if (count < 2) return;
    if (el.scrollLeft <= 2) { setActive(0); return; }
    if (el.scrollLeft >= el.scrollWidth - el.clientWidth - 2) { setActive(count - 1); return; }
    const mid = el.scrollLeft + el.clientWidth / 2;
    let best = 0;
    let bestDist = Infinity;
    Array.from(el.children).forEach((card, i) => {
      const d = Math.abs(card.offsetLeft + card.offsetWidth / 2 - mid);
      if (d < bestDist) { bestDist = d; best = i; }
    });
    setActive(best);
  }, [count, measureEdges]);

  useEffect(() => {
    if (count < 2) return undefined;
    const timer = setInterval(() => {
      const el = scroller.current;
      if (paused.current || document.hidden || !el) return;
      if (isWide()) {
        if (el.scrollWidth <= el.clientWidth + 4) return; // everything already fits
        if (el.scrollLeft >= el.scrollWidth - el.clientWidth - 4) el.scrollTo({ left: 0, behavior: 'smooth' });
        else nudge(1);
        return;
      }
      goTo((active + 1) % count);
    }, AUTOPLAY_MS);
    return () => clearInterval(timer);
  }, [count, active, goTo, nudge]);

  if (!count) return null;
  // The admin picked a landscape / square shape for this set: show it as a strip in that shape instead of portrait cards.
  const ratio = groupRatio(banners);
  if (ratio && !isPortraitRatio(ratio)) return <BannerStrip banners={banners} onOpen={onOpen} accent={accent} ratio={ratio} />;
  const single = count === 1;

  return (
    <section
      aria-label="Promotions"
      data-testid="landing-banner"
      className="relative"
      onMouseEnter={() => { paused.current = true; }}
      onMouseLeave={() => { paused.current = false; }}
      onTouchStart={() => { paused.current = true; }}
      onTouchEnd={() => { setTimeout(() => { paused.current = false; }, 6000); }}
    >
      <div
        ref={scroller}
        onScroll={onScroll}
        className="relative flex gap-3 overflow-x-auto no-scrollbar snap-x snap-mandatory -mx-3 px-3 pb-1"
        style={{ WebkitOverflowScrolling: 'touch' }}
      >
        {banners.map((b, i) => {
          const clickable = Boolean(b.linkUrl);
          const src = b.mobileImageUrl || b.imageUrl;
          return (
            <div
              key={b.id || i}
              data-testid="landing-banner-card"
              role={clickable ? 'link' : undefined}
              tabIndex={clickable ? 0 : undefined}
              onClick={() => clickable && onOpen?.(b.linkUrl)}
              onKeyDown={(e) => { if (clickable && e.key === 'Enter') onOpen?.(b.linkUrl); }}
              style={{ aspectRatio: ratioCss(ratio || '3:4') }}
              className={`relative flex-shrink-0 snap-center md:snap-start overflow-hidden rounded-[18px] bg-slate-100 border border-black/5 shadow-sm ${
                single
                  ? 'w-[80%] mx-auto md:w-[300px]'
                  : 'w-[58%] sm:w-[38%] md:w-[calc((100%-1.5rem)/3)] lg:w-[calc((100%-2.25rem)/4)] xl:w-[calc((100%-3rem)/5)]'
              } ${clickable ? 'cursor-pointer' : ''}`}
            >
              <img
                src={getImageUrl(src)}
                alt={b.title || ''}
                className="w-full h-full object-cover"
                loading={i < 5 ? 'eager' : 'lazy'}
                decoding="async"
                draggable={false}
                onError={handleImageError}
              />
              {(b.subtitle || b.ctaText) && (
                <div className="absolute inset-x-0 bottom-0 p-3 md:p-4 bg-gradient-to-t from-black/60 to-transparent text-white">
                  {b.subtitle && <p className="text-[13px] md:text-[15px] font-bold leading-tight line-clamp-2">{b.subtitle}</p>}
                  {b.ctaText && (
                    <span className="inline-block mt-1.5 px-3 py-1 rounded-full bg-white text-[11px] md:text-[12px] font-black" style={{ color: accent }}>
                      {b.ctaText}
                    </span>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {!single && (
        <>
          {edges.left && (
            <button type="button" aria-label="Previous banner" data-testid="landing-banner-prev" onClick={() => nudge(-1)} className="hidden md:flex absolute left-1 top-1/2 -translate-y-1/2 w-10 h-14 rounded-r-xl bg-white/95 shadow-md items-center justify-center hover:bg-white" style={{ color: accent }}>
              <ChevronLeft size={22} />
            </button>
          )}
          {edges.right && (
            <button type="button" aria-label="Next banner" data-testid="landing-banner-next" onClick={() => nudge(1)} className="hidden md:flex absolute right-1 top-1/2 -translate-y-1/2 w-10 h-14 rounded-l-xl bg-white/95 shadow-md items-center justify-center hover:bg-white" style={{ color: accent }}>
              <ChevronRight size={22} />
            </button>
          )}
          {pager.pages > 1 && (
            <div className="hidden md:flex justify-center gap-1.5 mt-2" data-testid="landing-banner-pages">
              {Array.from({ length: pager.pages }, (_, p) => (
                <button
                  key={p}
                  type="button"
                  aria-label={`Page ${p + 1}`}
                  onClick={() => goToPage(p)}
                  className={`h-1.5 rounded-full transition-all duration-300 ${p === pager.page ? 'w-4' : 'w-1.5 bg-slate-300'}`}
                  style={p === pager.page ? { backgroundColor: accent } : undefined}
                />
              ))}
            </div>
          )}
          <div className="flex md:hidden justify-center gap-1.5 mt-2" data-testid="landing-banner-dots">
            {banners.map((b, i) => (
              <button
                key={b.id || i}
                type="button"
                aria-label={`Banner ${i + 1}`}
                onClick={() => goTo(i)}
                className={`h-1.5 rounded-full transition-all duration-300 ${i === active ? 'w-4' : 'w-1.5 bg-slate-300'}`}
                style={i === active ? { backgroundColor: accent } : undefined}
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
};

export default PeekBannerCarousel;
