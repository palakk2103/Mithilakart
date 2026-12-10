import { useCallback, useEffect, useRef, useState } from 'react';
import { getImageUrl, handleImageError } from '../../../../../shared/utils/imageUtils';
import { getCategoryListingBanners } from '../../../services/storefrontApi';

const AUTOPLAY_MS = 4500;

/**
 * Banner strip for a category listing page (Mithilak sidebar page): one full 16:9 banner at a time inside
 * the right-hand panel, rounded like the old "Fresh & Premium Products" label, swipeable with dots + autoplay.
 * Shows the category's own banners; with none, the parent ("All") banners; with none either, renders nothing.
 */
const ListingBannerSlider = ({ categoryId, fallbackCategoryId = null, onOpen, className = '' }) => {
  const [state, setState] = useState({ key: null, banners: [] });
  const scroller = useRef(null);
  const paused = useRef(false);
  const [active, setActive] = useState(0);
  const key = categoryId ? `${categoryId}|${fallbackCategoryId || ''}` : null;

  useEffect(() => {
    if (!key) return undefined;
    let cancelled = false;
    (async () => {
      let list = await getCategoryListingBanners(categoryId).catch(() => []);
      if (!list?.length && fallbackCategoryId && String(fallbackCategoryId) !== String(categoryId)) {
        list = await getCategoryListingBanners(fallbackCategoryId).catch(() => []);
      }
      if (!cancelled) { setState({ key, banners: Array.isArray(list) ? list : [] }); setActive(0); }
    })();
    return () => { cancelled = true; };
  }, [key, categoryId, fallbackCategoryId]);

  const banners = state.key === key ? state.banners : [];
  const count = banners.length;

  const goTo = useCallback((i) => {
    const el = scroller.current;
    if (el) el.scrollTo({ left: i * el.clientWidth, behavior: 'smooth' });
  }, []);

  const onScroll = useCallback(() => {
    const el = scroller.current;
    if (!el || !el.clientWidth) return;
    setActive(Math.round(el.scrollLeft / el.clientWidth));
  }, []);

  useEffect(() => {
    if (count < 2) return undefined;
    const timer = setInterval(() => {
      if (paused.current || document.hidden) return;
      goTo((active + 1) % count);
    }, AUTOPLAY_MS);
    return () => clearInterval(timer);
  }, [count, active, goTo]);

  if (!count) return null;

  return (
    <section
      data-testid="listing-banners"
      aria-label="Promotions"
      className={className}
      onMouseEnter={() => { paused.current = true; }}
      onMouseLeave={() => { paused.current = false; }}
      onTouchStart={() => { paused.current = true; }}
      onTouchEnd={() => { setTimeout(() => { paused.current = false; }, 6000); }}
    >
      <div ref={scroller} onScroll={onScroll} className="flex overflow-x-auto no-scrollbar snap-x snap-mandatory rounded-xl" style={{ WebkitOverflowScrolling: 'touch' }}>
        {banners.map((b, i) => {
          const clickable = Boolean(b.linkUrl);
          return (
            <div
              key={b.id || i}
              data-testid="listing-banner"
              role={clickable ? 'link' : undefined}
              onClick={() => clickable && onOpen?.(b.linkUrl)}
              className={`relative w-full flex-shrink-0 snap-center aspect-[16/9] overflow-hidden rounded-xl bg-slate-100 ${clickable ? 'cursor-pointer' : ''}`}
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
      {count > 1 && (
        <div className="flex justify-center gap-1.5 mt-1.5" data-testid="listing-banner-dots">
          {banners.map((b, i) => (
            <button
              key={b.id || i}
              type="button"
              aria-label={`Banner ${i + 1}`}
              onClick={() => goTo(i)}
              className={`h-1.5 rounded-full transition-all duration-300 ${i === active ? 'w-4 bg-[color:var(--ml-primary,#207C8A)]' : 'w-1.5 bg-slate-300'}`}
            />
          ))}
        </div>
      )}
    </section>
  );
};

export default ListingBannerSlider;
