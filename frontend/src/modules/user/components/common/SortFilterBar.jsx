import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import useStickyTop from '../../../../shared/hooks/useStickyTop';
import useTabTheme from '../../../../shared/hooks/useTabTheme';

/**
 * The one look of "Sort" / "Filters" everywhere in the shop. Colours follow the tab
 * (admin Tab Themes): a light tint for the labels and buttons, solid when chosen.
 */

const SOLID = {
  mithilakart: 'var(--mk-dark,#3E5A44)',
  mithilak: 'var(--ml-primary,#207C8A)',
  quickshop: 'var(--qs-primary,#F26522)',
  freshgrocery: 'var(--fg-primary,#D9A21B)',
};
// Mithilakart's solid colour is a dark olive whose tint looks grey, so its light shades come from the bright green.
const LIGHT = { mithilakart: 'var(--mk-primary,#65B842)' };

const useToneStyle = (flow) => {
  const { activeFlow } = useTabTheme();
  const key = SOLID[flow || activeFlow] ? flow || activeFlow : 'mithilakart';
  const solid = SOLID[key];
  const light = LIGHT[key] || solid;
  return {
    '--sf': solid,
    '--sf-tint': `color-mix(in srgb, ${light} 16%, white)`,
    '--sf-line': `color-mix(in srgb, ${light} 30%, white)`,
    '--sf-ink': `color-mix(in srgb, ${solid} 82%, black)`,
    '--sf-wash': `color-mix(in srgb, ${light} 5%, white)`,
  };
};

/** Stays under the header while the products scroll behind it. */
export const StickyTools = ({ children, className = '', flow, resetKey }) => {
  const top = useStickyTop();
  const tone = useToneStyle(flow);
  const marker = useRef(null);
  const firstKey = useRef(resetKey);

  // A new sort / filter while scrolled deep: go back to the first product of the new list.
  useEffect(() => {
    if (firstKey.current === resetKey) return;
    firstKey.current = resetKey;
    const gap = marker.current ? marker.current.getBoundingClientRect().top - top : 0;
    if (gap < 0) window.scrollBy(0, gap);
  }, [resetKey, top]);

  return (
    <>
      <div ref={marker} aria-hidden="true" />
      <div className={`sticky z-30 border-b border-[color:var(--sf-line)] ${className}`} style={{ ...tone, top }} data-testid="sticky-tools">
        {children}
      </div>
      {/* Breathing room between the bar and the first products, on every page that uses it. */}
      <div aria-hidden="true" className="h-2.5" />
    </>
  );
};

/** "Sort:" / "Filters:" label, a sliding row of choices and a round arrow to slide it. */
export const ChipRow = ({ icon: Icon, label, children, flow, testId }) => {
  const tone = useToneStyle(flow);
  const scroller = useRef(null);
  const [slide, setSlide] = useState({ overflow: false, atEnd: false });

  const measure = useCallback(() => {
    const el = scroller.current;
    if (!el) return;
    const overflow = el.scrollWidth - el.clientWidth > 2;
    const atEnd = overflow && el.scrollLeft + el.clientWidth >= el.scrollWidth - 2;
    setSlide((s) => (s.overflow === overflow && s.atEnd === atEnd ? s : { overflow, atEnd }));
  }, []);

  // Choices arrive late (brands, translations), so measure after every render and on resize.
  useLayoutEffect(measure);
  useEffect(() => {
    const observer = new ResizeObserver(measure);
    if (scroller.current) observer.observe(scroller.current);
    return () => observer.disconnect();
  }, [measure]);

  const move = () => {
    const el = scroller.current;
    if (slide.atEnd) el.scrollTo({ left: 0, behavior: 'smooth' });
    else el.scrollBy({ left: el.clientWidth * 0.75, behavior: 'smooth' });
  };

  return (
    <div className="flex items-center gap-2" style={tone} data-testid={testId}>
      {label && (
        <span className="h-[34px] pl-2.5 pr-3 rounded-full bg-[color:var(--sf-tint)] text-[color:var(--sf-ink)] text-[12.5px] font-black flex items-center gap-1.5 flex-shrink-0" data-testid="chip-row-label">
          {Icon && <Icon size={15} strokeWidth={2.5} />}
          {label}:
        </span>
      )}
      <div ref={scroller} onScroll={measure} className="flex-1 min-w-0 flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5" data-testid="chip-scroller">
        {children}
      </div>
      {slide.overflow && (
        <button
          type="button"
          onClick={move}
          aria-label={slide.atEnd ? 'Slide back' : 'Slide for more'}
          data-testid="chip-slide"
          className="w-[34px] h-[34px] rounded-full bg-white border border-[color:var(--sf-line)] shadow-sm text-[color:var(--sf-ink)] flex items-center justify-center flex-shrink-0 active:scale-90"
        >
          {slide.atEnd ? <ChevronLeft size={17} strokeWidth={2.8} /> : <ChevronRight size={17} strokeWidth={2.8} />}
        </button>
      )}
    </div>
  );
};

/** One choice. `tinted` is for buttons that open a menu (light colour even when nothing is chosen). */
export const Chip = ({ active = false, tinted = false, className = '', children, ...props }) => (
  <button
    type="button"
    aria-pressed={active}
    className={`h-[34px] px-3.5 rounded-full border text-[12.5px] font-bold whitespace-nowrap flex-shrink-0 flex items-center gap-1.5 cursor-pointer transition-colors active:scale-95 ${
      active
        ? 'bg-[color:var(--sf)] border-[color:var(--sf)] text-white shadow-sm'
        : tinted
          ? 'bg-[color:var(--sf-tint)] border-[color:var(--sf-line)] text-[color:var(--sf-ink)]'
          : 'bg-white border-[color:var(--sf-line)] text-slate-700'
    } ${className}`}
    {...props}
  >
    {children}
  </button>
);
