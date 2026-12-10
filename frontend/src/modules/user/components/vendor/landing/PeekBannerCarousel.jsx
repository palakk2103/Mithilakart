import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { getImageUrl, handleImageError } from '../../../../../shared/utils/imageUtils';

const AUTOPLAY_MS = 4500;

/**
 * Amazon-style category banner row: portrait 3:4 cards that swipe sideways.
 * The first card sits flush left with the next one peeking in, middle cards are
 * centred with both neighbours peeking, the last card shows only the previous one.
 * (Plain scroll-snap: the browser clamps the first/last card to the edges for us.)
 * A single banner is shown at full width. Used for Mithilakart + Mithilak category pages.
 */
const PeekBannerCarousel = ({ banners = [], onOpen, accent = '#3E5A44' }) => {
  const scroller = useRef(null);
  const paused = useRef(false);
  const [active, setActive] = useState(0);
  const count = banners.length;

  const targetLeft = useCallback((i) => {
    const el = scroller.current;
    const card = el?.children[i];
    if (!el || !card) return 0;
    const max = el.scrollWidth - el.clientWidth;
    return Math.min(Math.max(card.offsetLeft - (el.clientWidth - card.offsetWidth) / 2, 0), max);
  }, []);

  const goTo = useCallback((i) => {
    scroller.current?.scrollTo({ left: targetLeft(i), behavior: 'smooth' });
  }, [targetLeft]);

  // Which card is "current" = the one whose centre is nearest the viewport centre (edges clamp).
  const onScroll = useCallback(() => {
    const el = scroller.current;
    if (!el || count < 2) return;
    if (el.scrollLeft <= 2) return setActive(0);
    if (el.scrollLeft >= el.scrollWidth - el.clientWidth - 2) return setActive(count - 1);
    const mid = el.scrollLeft + el.clientWidth / 2;
    let best = 0;
    let bestDist = Infinity;
    Array.from(el.children).forEach((card, i) => {
      const d = Math.abs(card.offsetLeft + card.offsetWidth / 2 - mid);
      if (d < bestDist) { bestDist = d; best = i; }
    });
    setActive(best);
  }, [count]);

  useEffect(() => {
    if (count < 2) return undefined;
    const timer = setInterval(() => {
      if (paused.current || document.hidden) return;
      goTo((active + 1) % count);
    }, AUTOPLAY_MS);
    return () => clearInterval(timer);
  }, [count, active, goTo]);

  if (!count) return null;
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
              className={`relative flex-shrink-0 snap-center aspect-[3/4] overflow-hidden rounded-[18px] bg-slate-100 border border-black/5 shadow-sm ${
                single ? 'w-full md:w-[340px] md:mx-auto' : 'w-[72%] sm:w-[48%] md:w-[300px] lg:w-[320px]'
              } ${clickable ? 'cursor-pointer' : ''}`}
            >
              <img
                src={getImageUrl(src)}
                alt={b.title || ''}
                className="w-full h-full object-cover"
                loading={i < 2 ? 'eager' : 'lazy'}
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
          <button type="button" aria-label="Previous banner" onClick={() => goTo(Math.max(active - 1, 0))} className="hidden md:flex absolute left-1 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/95 shadow items-center justify-center hover:bg-white" style={{ color: accent }}>
            <ChevronLeft size={18} />
          </button>
          <button type="button" aria-label="Next banner" onClick={() => goTo(Math.min(active + 1, count - 1))} className="hidden md:flex absolute right-1 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/95 shadow items-center justify-center hover:bg-white" style={{ color: accent }}>
            <ChevronRight size={18} />
          </button>
          <div className="flex justify-center gap-1.5 mt-2" data-testid="landing-banner-dots">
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
