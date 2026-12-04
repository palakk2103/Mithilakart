import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronRight, Gift, Sparkles } from 'lucide-react';
import { getPackages } from '../../services/packageApi';
import { formatPrice } from '../../../../shared/utils/priceFormatter';
import { getImageUrl, handleImageError } from '../../../../shared/utils/imageUtils';

const AUTO_MS = 4500;

/**
 * Landing-page introduction to the admin-managed customisable packages (e.g. Mithila Dwirangman):
 * one swipeable slide per active package, with dots and a gentle auto-advance. Each slide opens
 * the package. The full cards still live inside each package's own category page (PackagePromo).
 * Renders nothing when the tab has no active package.
 */
const PackageIntroSlider = ({ marketplaceTab = 'mithilak', className = '' }) => {
  const navigate = useNavigate();
  const [packages, setPackages] = useState([]);
  const [active, setActive] = useState(0);
  const trackRef = useRef(null);
  const pausedRef = useRef(false);
  const activeRef = useRef(0);
  const select = useCallback((i) => { activeRef.current = i; setActive(i); }, []);

  useEffect(() => {
    let cancelled = false;
    getPackages(marketplaceTab)
      .then((data) => { if (!cancelled) setPackages(Array.isArray(data) ? data : (data?.data || [])); })
      .catch(() => { /* the slider is an extra: no packages → nothing shown */ });
    return () => { cancelled = true; };
  }, [marketplaceTab]);

  const count = packages.length;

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
    <section className={className} data-testid="package-intro" aria-label="Customisable packages">
      <div className="flex items-center gap-1.5 mb-2">
        <Sparkles size={16} className="text-[color:var(--ml-primary,#207C8A)]" />
        <h2 className="text-[16px] md:text-[18px] font-black text-[#3F2A20] tracking-tight">Customisable Packages</h2>
      </div>

      <div
        ref={trackRef}
        onScroll={onScroll}
        onPointerDown={pause}
        onPointerUp={resume}
        onPointerCancel={resume}
        onMouseEnter={pause}
        onMouseLeave={resume}
        className="flex gap-3 overflow-x-auto snap-x snap-mandatory no-scrollbar"
        data-testid="package-intro-track"
      >
        {packages.map((pkg, i) => (
          <button
            key={pkg.id}
            type="button"
            data-testid="package-intro-slide"
            aria-label={`${pkg.name} — slide ${i + 1} of ${count}`}
            onClick={() => navigate(`/package/${pkg.slug}`)}
            className="snap-start flex-shrink-0 w-full md:w-[calc(50%-6px)] text-left rounded-2xl overflow-hidden flex items-stretch border border-[#EADCC9]/70 bg-gradient-to-br from-[#FFF8EE] to-[#EAF4F6] shadow-sm active:scale-[0.99] transition-transform"
          >
            <span className="w-[112px] sm:w-[140px] flex-shrink-0 relative bg-slate-100">
              <img src={getImageUrl(pkg.imageUrl)} alt="" className="absolute inset-0 w-full h-full object-cover" loading={i === 0 ? 'eager' : 'lazy'} decoding="async" onError={handleImageError} />
            </span>
            <span className="flex-1 min-w-0 p-3.5 flex flex-col">
              <span className="flex items-center gap-1 text-[10.5px] font-black uppercase tracking-wide text-[color:var(--ml-primary,#207C8A)]">
                <Gift size={12} /> Customisable package
              </span>
              <span className="block text-[15.5px] md:text-[17px] font-extrabold text-slate-900 leading-snug mt-0.5 line-clamp-2">{pkg.name}</span>
              <span className="block text-[12px] text-slate-600 mt-0.5">{pkg.items?.length || 0} items · tick only what you need</span>
              <span className="mt-auto pt-2 flex items-center justify-between gap-2">
                <span className="text-[14.5px] font-extrabold text-slate-900">
                  {formatPrice(pkg.minPrice)} <span className="text-[11.5px] font-semibold text-slate-500">– {formatPrice(pkg.fullPrice)}</span>
                </span>
                <span className="flex items-center gap-0.5 text-[12px] font-black text-white bg-[color:var(--ml-primary,#207C8A)] rounded-full pl-3 pr-2 py-1.5">
                  Customise <ChevronRight size={14} strokeWidth={3} />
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
              data-testid="package-intro-dot"
              onClick={() => { select(i); goTo(i); }}
              className={`h-1.5 rounded-full transition-all duration-300 ${i === active ? 'w-5 bg-[color:var(--ml-primary,#207C8A)]' : 'w-1.5 bg-slate-300'}`}
            />
          ))}
        </div>
      )}
    </section>
  );
};

export default PackageIntroSlider;
