import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronRight, Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import { addCartItem } from '../../services/cartApi';
import { dispatchCartUpdated, ensureLoggedIn, getMarketplaceTab, TAB_TO_COMMERCE_FLOW } from '../../utils/cartUtils';
import { formatPrice } from '../../../../shared/utils/priceFormatter';
import { getImageUrl, handleImageError } from '../../../../shared/utils/imageUtils';
import { tName } from '../../../../shared/utils/translateName';
import { packageTitle } from '../../utils/packageTitle';

const AUTO_MS = 4500;

const headingOf = (pkg, t) => packageTitle(tName((pkg.categoryName || '').trim()) || pkg.name, t);

/**
 * One swipeable slide per customisable package, with dots and a gentle auto-advance; each slide
 * opens the package. Shared by the landing intro, and by category pages (where it sits under the
 * subcategories). Renders nothing for an empty list. `showHeading` is off where the page title
 * above it already says "<category> Package".
 */
const PackageSlider = ({ packages = [], className = '', testId = 'package-intro', showHeading = true }) => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [active, setActive] = useState(0);
  const trackRef = useRef(null);
  const pausedRef = useRef(false);
  const activeRef = useRef(0);
  const select = useCallback((i) => { activeRef.current = i; setActive(i); }, []);
  const [added, setAdded] = useState(() => new Set()); // packages put in the cart from here
  const [addingId, setAddingId] = useState(null);
  const addedRef = useRef(new Set()); // same ids, readable from the auto-advance timer

  // Adds the package as it is (every item), like "Add to Cart" on the package page without changing anything.
  const addToCart = async (pkg) => {
    if (addingId) return;
    try {
      ensureLoggedIn('Please log in to add this package to your cart');
    } catch {
      return; // the login prompt is already on its way
    }
    setAddingId(pkg.id);
    const tab = getMarketplaceTab();
    try {
      await addCartItem({
        packageId: pkg.id,
        selectedItemIds: (pkg.items || []).map((it) => it.id),
        quantity: 1,
        marketplaceTab: tab,
        commerceFlow: TAB_TO_COMMERCE_FLOW[tab] || 'mithilak',
      });
      dispatchCartUpdated();
      addedRef.current.add(pkg.id);
      setAdded(new Set(addedRef.current));
      toast.success('Package added to your cart');
    } catch (err) {
      toast.error(err?.message || 'Could not add the package to your cart');
    } finally {
      setAddingId(null);
    }
  };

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
      // Stay on a package that was just added, so its "Go to Cart" stays in view.
      if (pausedRef.current || addedRef.current.has(trackRef.current?.children?.[activeRef.current]?.dataset.id)) return;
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
      {showHeading && <h2 className="grid text-[16px] md:text-[18px] font-black text-[#3F2A20] tracking-tight leading-snug mb-2" data-testid={`${testId}-heading`}>
        {packages.map((pkg, i) => (
          <span key={pkg.id} aria-hidden={i !== current} className={`col-start-1 row-start-1 flex items-center gap-2 ${i === current ? '' : 'invisible'}`}>
            <Sparkles size={16} className="text-[color:var(--ml-primary,#207C8A)] flex-shrink-0" />
            <span className="min-w-0 break-words">{headingOf(pkg, t)}</span>
          </span>
        ))}
      </h2>}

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
          // The card opens the package; the buttons are the keyboard way in.
          <div
            key={pkg.id}
            role="group"
            data-id={pkg.id}
            data-testid={`${testId}-slide`}
            aria-label={`${pkg.name} — slide ${i + 1} of ${count}`}
            onClick={() => navigate(`/package/${pkg.slug}`)}
            className="snap-start flex-shrink-0 w-full md:w-[calc(50%-6px)] cursor-pointer rounded-2xl overflow-hidden flex flex-col border border-[#EADCC9]/70 bg-gradient-to-br from-[#FFF8EE] to-[#EAF4F6] shadow-sm"
          >
            <span className="flex-1 flex items-stretch">
              <span className="w-[112px] sm:w-[140px] min-h-[104px] flex-shrink-0 relative bg-slate-100">
                <img src={getImageUrl(pkg.imageUrl)} alt="" className="absolute inset-0 w-full h-full object-cover" loading={i === 0 ? 'eager' : 'lazy'} decoding="async" onError={handleImageError} />
              </span>
              <span className="flex-1 min-w-0 p-3.5 flex flex-col">
                <span className="block text-[15.5px] md:text-[17px] font-extrabold text-slate-900 leading-snug line-clamp-2">{pkg.name}</span>
                <span className="block text-[12px] text-slate-600 mt-0.5">{pkg.items?.length || 0} items · tick only what you need</span>
                <span className="mt-auto pt-2 text-[14.5px] font-extrabold text-slate-900">
                  {formatPrice(pkg.minPrice)} <span className="text-[11.5px] font-semibold text-slate-500">– {formatPrice(pkg.fullPrice)}</span>
                </span>
              </span>
            </span>
            <span className="grid grid-cols-2 gap-2 p-2.5 border-t border-[#EADCC9]/60">
              <button
                type="button"
                data-testid="package-cart-button"
                disabled={addingId === pkg.id}
                onClick={(e) => { e.stopPropagation(); if (added.has(pkg.id)) navigate('/cart'); else addToCart(pkg); }}
                className="min-w-0 min-h-[36px] px-1.5 py-1.5 rounded-full border border-[color:var(--ml-primary,#207C8A)] bg-white text-[color:var(--ml-primary,#207C8A)] text-[12px] font-black leading-tight text-center break-words active:scale-95 transition-transform disabled:opacity-60"
              >
                {addingId === pkg.id ? 'Adding…' : added.has(pkg.id) ? t('auto.goToCart', 'Go to Cart') : (pkg.cartButtonText || '').trim() || t('common.addToCart', 'Add to Cart')}
              </button>
              <button
                type="button"
                data-testid="package-button"
                onClick={(e) => { e.stopPropagation(); navigate(`/package/${pkg.slug}`); }}
                className="min-w-0 min-h-[36px] flex items-center justify-center gap-0.5 px-1.5 py-1.5 rounded-full bg-[color:var(--ml-primary,#207C8A)] text-white text-[12px] font-black active:scale-95 transition-transform"
              >
                <span className="min-w-0 text-center leading-tight break-words">{(pkg.buttonText || '').trim() || 'Customise'}</span> <ChevronRight size={14} strokeWidth={3} className="flex-shrink-0" />
              </button>
            </span>
          </div>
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
