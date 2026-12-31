import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FileText, Layers, Loader2, Package, ShoppingCart, Store, Users } from 'lucide-react';
import SearchInput from '../../../shared/components/SearchInput';
import { searchApi } from '../services/api';
import { matchesSearch } from '../utils/listSearch';

const KINDS = [
  { key: 'customers', label: 'Customers', Icon: Users, to: (r) => `/admin/users/${r.id}` },
  { key: 'orders', label: 'Orders', Icon: ShoppingCart, to: (r) => `/admin/orders/${r.id}` },
  { key: 'products', label: 'Products', Icon: Package, to: (r) => `/admin/inventory/all?search=${encodeURIComponent(r.title)}` },
  { key: 'sellers', label: 'Vendors', Icon: Store, to: (r) => `/admin/vendors/${r.id}` },
  { key: 'categories', label: 'Categories', Icon: Layers, to: (r) => `/admin/categories?search=${encodeURIComponent(r.title)}` },
];

/**
 * The search box at the top of the admin panel: pages of the panel, plus
 * customers, orders, products, vendors and categories from the database.
 */
const GlobalSearch = ({ pages, autoFocus = false, onDone }) => {
  const navigate = useNavigate();
  const inputRef = useRef(null);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [found, setFound] = useState({ term: '', data: null, error: null });
  const term = query.trim();
  const wantsRecords = term.length >= 2;

  useEffect(() => {
    if (term.length < 2) return undefined;
    let stale = false;
    const timer = setTimeout(async () => {
      const { data, error } = await searchApi.global(term);
      if (!stale) setFound({ term, data, error });
    }, 300);
    return () => { stale = true; clearTimeout(timer); };
  }, [term]);

  const loading = wantsRecords && found.term !== term;
  const groups = [];
  // Every word typed is in the page's name or its menu group; pages named so come first.
  const words = term.toLowerCase().split(/\s+/);
  const pageRows = term
    ? pages.filter((p) => words.every((w) => `${p.name} ${p.section}`.toLowerCase().includes(w)))
      .sort((a, b) => Number(matchesSearch(words[0], b.name)) - Number(matchesSearch(words[0], a.name)))
      .slice(0, 5)
      .map((p) => ({ id: p.path, title: p.name, detail: p.section, to: p.path, Icon: FileText }))
    : [];
  if (pageRows.length) groups.push({ key: 'pages', label: 'Pages', rows: pageRows });
  if (wantsRecords && !loading) {
    KINDS.forEach(({ key, label, Icon, to }) => {
      const rows = (found.data?.[key] || []).map((r) => ({ ...r, to: to(r), Icon }));
      if (rows.length) groups.push({ key, label, rows });
    });
  }
  const rows = groups.flatMap((g) => g.rows);

  const go = (row) => {
    navigate(row.to);
    setQuery('');
    setOpen(false);
    inputRef.current?.blur();
    onDone?.();
  };

  const onKeyDown = (e) => {
    if (e.key === 'Escape') {
      setOpen(false);
      onDone?.();
      return;
    }
    if (!rows.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => (i + (e.key === 'ArrowDown' ? 1 : rows.length - 1)) % rows.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      go(rows[Math.min(active, rows.length - 1)]);
    }
  };

  const type = (text) => { setQuery(text); setOpen(true); setActive(0); };
  let position = -1;

  return (
    <div className="relative" data-testid="admin-global-search">
      <SearchInput
        ref={inputRef}
        type="text"
        value={query}
        autoFocus={autoFocus}
        autoComplete="off"
        onChange={(e) => type(e.target.value)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
        onVoice={(text) => { inputRef.current?.focus(); type(text); }}
        placeholder="Search customers, orders, products..."
        aria-label="Search the admin panel"
      />

      {open && term && (
        // Keeping the focus in the box lets a tap on a result land before the list closes.
        <div
          onMouseDown={(e) => e.preventDefault()}
          data-testid="admin-global-results"
          className="absolute top-full right-0 left-0 mt-2 max-h-[65vh] overflow-y-auto bg-white border border-slate-100 rounded-3xl shadow-2xl z-50 p-2 text-left"
        >
          {groups.map((group) => (
            <div key={group.key}>
              <p className="px-4 pt-2 pb-1 text-[10px] font-black text-slate-400 uppercase tracking-widest">{group.label}</p>
              {group.rows.map((row) => {
                position += 1;
                const mine = position;
                return (
                  <button
                    key={`${group.key}-${row.id}`}
                    type="button"
                    onClick={() => go(row)}
                    onMouseEnter={() => setActive(mine)}
                    className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-left ${mine === active ? 'bg-slate-100' : ''}`}
                  >
                    <span className="w-8 h-8 shrink-0 bg-slate-100 text-slate-600 rounded-lg flex items-center justify-center"><row.Icon size={14} /></span>
                    <span className="min-w-0">
                      <span className="block text-sm font-bold text-slate-800 truncate">{row.title}</span>
                      {row.detail && <span className="block text-[11px] font-medium text-slate-400 truncate">{row.detail}</span>}
                    </span>
                  </button>
                );
              })}
            </div>
          ))}
          {loading && (
            <p className="flex items-center justify-center gap-2 px-4 py-4 text-xs font-bold text-slate-400">
              <Loader2 size={14} className="animate-spin" /> Searching records...
            </p>
          )}
          {!loading && found.error && wantsRecords && (
            <p className="px-4 py-4 text-sm text-rose-500 font-medium text-center">Could not search records. Please try again.</p>
          )}
          {!loading && !found.error && !rows.length && (
            <p className="px-4 py-6 text-sm text-slate-400 font-medium text-center">
              {wantsRecords ? `Nothing found for "${term}".` : 'Type at least 2 letters to search records.'}
            </p>
          )}
        </div>
      )}
    </div>
  );
};

export default GlobalSearch;
