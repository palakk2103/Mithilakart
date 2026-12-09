import { useLayoutEffect, useRef } from 'react';

/**
 * A label whose box is exactly as wide as its widest line.
 *
 * A wrapped label normally keeps the full width it was offered, so a short last word leaves
 * empty space on its right. Fitting the box to the real text lets a parent centre
 * "icon + label" and get the same space on the left and the right, whatever the text length.
 */
const FitLabel = ({ className = '', children }) => {
  const ref = useRef(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    let cancelled = false;
    const fit = () => {
      if (cancelled) return;
      el.style.width = '';
      const range = document.createRange();
      range.selectNodeContents(el);
      const widths = [...range.getClientRects()].map((r) => r.width).filter((w) => w > 0);
      if (widths.length) el.style.width = `${Math.ceil(Math.max(...widths)) + 1}px`;
    };
    fit();
    // Web fonts change the text width once they arrive.
    document.fonts?.ready?.then(fit).catch(() => {});
    return () => { cancelled = true; };
  }, [children, className]);

  return <span ref={ref} className={className}>{children}</span>;
};

export default FitLabel;
