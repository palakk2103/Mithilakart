import { useCallback, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';

const readSaved = (key) => {
  try { return sessionStorage.getItem(key); } catch { return null; }
};

/** State of the search box a category page shows in its header (see HeaderSearch.jsx). */
const useHeaderSearch = () => {
  const location = useLocation();
  // One entry per history entry, so Back from a product returns to the same results.
  const storageKey = `mk_header_search:${location.pathname}:${location.key}`;
  const [query, setQuery] = useState(() => readSaved(storageKey) || '');
  const [open, setOpen] = useState(() => readSaved(storageKey) !== null);
  const [focusOnOpen, setFocusOnOpen] = useState(false); // not after Back: the keyboard would pop up
  const [debounced, setDebounced] = useState(() => query.trim());

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(query.trim()), 300);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    try {
      if (open) sessionStorage.setItem(storageKey, query);
      else sessionStorage.removeItem(storageKey);
    } catch { /* storage unavailable */ }
  }, [storageKey, open, query]);

  const openSearch = useCallback(() => { setFocusOnOpen(true); setOpen(true); }, []);
  const closeSearch = useCallback(() => { setOpen(false); setQuery(''); setDebounced(''); }, []);

  return { open, query, setQuery, focusOnOpen, openSearch, closeSearch, term: open && query.trim() ? debounced : '' };
};

export default useHeaderSearch;
