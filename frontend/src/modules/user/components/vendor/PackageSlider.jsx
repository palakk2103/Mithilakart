import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronRight, Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { formatPrice } from '../../../../shared/utils/priceFormatter';
import { getImageUrl, handleImageError } from '../../../../shared/utils/imageUtils';
import { tName } from '../../../../shared/utils/translateName';

const AUTO_MS = 4500;
const SAYS_PACKAGE = /(packages?|पैकेज|প্যাকেজ)\s*$/i;

// "<category> Package", so the admin never types a heading; a name already ending in "Package" is left alone.
const headingOf = (pkg, t) => {
  const name = tName((pkg.categoryName || '').trim()) || pkg.name;
  return SAYS_PACKAGE.test(name) ? name : t('auto.namePackage', { name, defaultValue: '{{name}} Package' });
};

/**
 * One swipeable slide per customisable package, with dots and a gentle auto-advance; each slide
 * opens the package. Shared by the landing intro, and by category pages (where it sits under the
 * subcategories). Renders nothing for an empty list.
 */
const PackageSlider = ({ packages = [], className = '', testId = 'package-intro' }) => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [active, setActive] = useState(0);
  const trackRef = useRef(null);
  const pausedRef = useRef(false);
  const activeRef = useRef(0);
  const select = useCallback((i) => { activeRef.current = i; setActive(i); }, []);

  const count = packages.length;
  const current = Math.min(active, Math.max(count - 1, 0));

  const goTo = useCallback((index) => {
    const track = trackRef.current;
    const slide = track?.children?.[index];
    if (!track || !slide) return;
    track.scrollTo({ left: slide.offsetLeft - track.offsetLeft, behavior: 'smooth' });
  }, []);

  // Which slide is showing follows the shopper's own swiping too.
  const onScroll = () => {
    const track = trackRef.current;
    if (!track || !track.children.length) return;
    const slideWidth = track.children[0].getBoundingClientRect().width + 12;
    const index = Math.round(track.scrollLeft / Math.max(slideWidth, 1));
    select(Math.min(Math.max(index, 0), count - 1));
  };

  useEffect(() => {
    if (count < 2) return undefined;
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    const timer = setInterval(() => {
      if (pausedRef.current) return;
      const next = (activeRef.current + 1) % count;
      select(next);
      goTo(next);
    }, AUTO_MS);
    return () => clearInterval(timer);
  }, [count, goTo, select]);

  if (!count) return null;

  const pause = () => { pausedRef.current = true; };
  const resume = () => { pausedRef.current = false; };

  return (
    <section className={className} data-testid={testId} aria-label="Customisable packages">
      {/* All headings share one cell, so the tallest sets the height and the cards don't jump while sliding. */}
      <h2 className="grid text-[16px] md:text-[18px] font-black text-[#3F2A20] tracking-tight leading-snug mb-2" data-testid={`${testId}-heading`}>
        {packages.map((pkg, i) => (
          <span key={pkg.id} aria-hidden={i !== current} className={`col-start-1 row-start-1 flex items-center gap-2 ${i === current ? '' : 'invisible'}`}>
            <Sparkles size={16} className="text-[color:var(--ml-primary,#207C8A)] flex-shrink-0" />
            <span className="min-w-0 break-words">{headingOf(pkg, t)}</span>
          </span>
        ))}
      </h2>

      <div
        ref={trackRef}
        onScroll={onScroll}
        onPointerDown={pause}
        onPointerUp={resume}
        onPointerCancel={resume}
        onMouseEnter={pause}
        onMouseLeave={resume}
        className="flex gap-3 overflow-x-auto snap-x snap-mandatory no-scrollbar"
        data-testid={`${testId}-track`}
      >
        {packages.map((pkg, i) => (
          <button
            key={pkg.id}
            type="button"
            data-testid={`${testId}-slide`}
            aria-label={`${pkg.name} — slide ${i + 1} of ${count}`}
            onClick={() => navigate(`/package/${pkg.slug}`)}
            className="snap-start flex-shrink-0 w-full md:w-[calc(50%-6px)] text-left rounded-2xl overflow-hidden flex items-stretch border border-[#EADCC9]/70 bg-gradient-to-br from-[#FFF8EE] to-[#EAF4F6] shadow-sm active:scale-[0.99] transition-transform"
          >
            <span className="w-[112px] sm:w-[140px] flex-shrink-0 relative bg-slate-100">
              <img src={getImageUrl(pkg.imageUrl)} alt="" className="absolute inset-0 w-full h-full object-cover" loading={i === 0 ? 'eager' : 'lazy'} decoding="async" onError={handleImageError} />
            </span>
            <span className="flex-1 min-w-0 p-3.5 flex flex-col">
              <span className="block text-[15.5px] md:text-[17px] font-extrabold text-slate-900 leading-snug line-clamp-2">{pkg.name}</span>
              <span className="block text-[12px] text-slate-600 mt-0.5">{pkg.items?.length || 0} items · tick only what you need</span>
              <span className="mt-auto pt-2 flex flex-wrap items-center justify-between gap-2">
                <span className="text-[14.5px] font-extrabold text-slate-900">
                  {formatPrice(pkg.minPrice)} <span className="text-[11.5px] font-semibold text-slate-500">– {formatPrice(pkg.fullPrice)}</span>
                </span>
                <span data-testid="package-button" className="ml-auto max-w-full flex items-center gap-0.5 text-[12px] font-black text-white bg-[color:var(--ml-primary,#207C8A)] rounded-full pl-3 pr-2 py-1.5">
                  <span className="min-w-0 text-center leading-tight">{(pkg.buttonText || '').trim() || 'Customise'}</span> <ChevronRight size={14} strokeWidth={3} className="flex-shrink-0" />
                </span>
              </span>
            </span>
          </button>
        ))}
      </div>

      {count > 1 && (
        <div className="flex justify-center gap-1.5 mt-2" role="tablist" aria-label="Package slides">
          {packages.map((pkg, i) => (
            <button
              key={pkg.id}
              type="button"
              role="tab"
              aria-selected={i === active}
              aria-label={`Show ${pkg.name}`}
              data-testid={`${testId}-dot`}
              onClick={() => { select(i); goTo(i); }}
              className={`h-1.5 rounded-full transition-all duration-300 ${i === active ? 'w-5 bg-[color:var(--ml-primary,#207C8A)]' : 'w-1.5 bg-slate-300'}`}
            />
          ))}
        </div>
      )}
    </section>
  );
};

export default PackageSlider;
