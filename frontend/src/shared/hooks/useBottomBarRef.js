import { useCallback, useRef } from 'react';

/** Ref for a page's own bar at the bottom of the screen: floating things (View Cart) sit above it. */
export default function useBottomBarRef() {
  const observer = useRef(null);
  return useCallback((el) => {
    observer.current?.disconnect();
    observer.current = null;
    const root = document.documentElement.style;
    if (!el) { root.removeProperty('--page-bar'); return; }
    const write = () => root.setProperty('--page-bar', `${el.offsetHeight}px`);
    write();
    if (typeof ResizeObserver === 'undefined') return;
    observer.current = new ResizeObserver(write);
    observer.current.observe(el, { box: 'border-box' });
  }, []);
}
