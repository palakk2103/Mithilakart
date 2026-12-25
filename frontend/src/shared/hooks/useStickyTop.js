import { useEffect, useState } from 'react';

/**
 * How far from the top of the screen a sticky bar must stop so it sits right under
 * the bars already stuck there (site header, category tabs, page header…).
 * Those are marked with `data-sticky-stack`; hidden ones are ignored.
 */
const useStickyTop = () => {
  const [top, setTop] = useState(0);

  useEffect(() => {
    let frame = 0;
    const measure = () => {
      frame = 0;
      let next = 0;
      document.querySelectorAll('[data-sticky-stack]').forEach((el) => {
        if (!el.offsetHeight) return;
        const at = parseFloat(window.getComputedStyle(el).top);
        next = Math.max(next, (Number.isFinite(at) ? at : 0) + el.offsetHeight);
      });
      // 1px under the bar above, so nothing shows through a sub-pixel gap.
      setTop(Math.max(0, Math.floor(next) - 1));
    };
    const schedule = () => { if (!frame) frame = window.requestAnimationFrame(measure); };

    schedule();
    const observer = new ResizeObserver(schedule);
    observer.observe(document.body);
    document.querySelectorAll('[data-sticky-stack]').forEach((el) => observer.observe(el));
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      window.cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, []);

  return top;
};

export default useStickyTop;
