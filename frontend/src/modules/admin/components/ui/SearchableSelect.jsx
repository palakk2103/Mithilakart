import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';

/**
 * A select for long lists: tap it, type to filter, pick one. The list opens inline (not as a floating
 * layer), so it also works inside a modal on a phone.
 * `options`: [{ value, label }]. `value` '' = nothing chosen (shows `emptyLabel`, which is also the
 * first row so the choice can be cleared). `onChange(value)` gets the chosen value.
 */
const SearchableSelect = ({
  options = [],
  value = '',
  onChange,
  emptyLabel = 'None',
  searchPlaceholder = 'Search…',
  ariaLabel,
  testId,
  className = '',
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const root = useRef(null);
  const input = useRef(null);

  const selected = useMemo(() => options.find((o) => String(o.value) === String(value)), [options, value]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? options.filter((o) => String(o.label).toLowerCase().includes(q)) : options;
  }, [options, query]);

  useEffect(() => {
    if (!open) return undefined;
    input.current?.focus();
    const away = (e) => { if (root.current && !root.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', away);
    document.addEventListener('touchstart', away);
    return () => { document.removeEventListener('mousedown', away); document.removeEventListener('touchstart', away); };
  }, [open]);

  const close = () => { setOpen(false); setQuery(''); };
  const pick = (v) => { onChange?.(v); close(); };

  return (
    <div ref={root} className={className} data-testid={testId} onKeyDown={(e) => { if (e.key === 'Escape' && open) { e.stopPropagation(); close(); } }}>
      <button
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => (open ? close() : setOpen(true))}
        className="w-full flex items-center justify-between gap-2 border rounded-xl px-4 py-3 text-sm font-bold text-left outline-none bg-white cursor-pointer"
      >
        <span className={`truncate ${selected ? '' : 'text-slate-500'}`}>{selected ? selected.label : emptyLabel}</span>
        <ChevronDown size={16} className={`flex-shrink-0 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="mt-1 border rounded-xl bg-white shadow-sm overflow-hidden" data-testid={testId ? `${testId}-panel` : undefined}>
          <div className="flex items-center gap-2 px-3 border-b">
            <Search size={15} className="text-slate-400 flex-shrink-0" />
            <input
              ref={input}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={searchPlaceholder}
              aria-label={`${ariaLabel || 'Options'} search`}
              className="flex-1 min-w-0 py-2.5 text-sm font-semibold outline-none bg-transparent"
              data-testid={testId ? `${testId}-search` : undefined}
            />
            {query && (
              <button type="button" aria-label="Clear search" onClick={() => { setQuery(''); input.current?.focus(); }} className="text-slate-400 hover:text-slate-600 cursor-pointer"><X size={14} /></button>
            )}
          </div>
          <ul role="listbox" aria-label={ariaLabel} className="max-h-60 overflow-y-auto py-1">
            {!query.trim() && (
              <li role="option" aria-selected={!value}>
                <button type="button" onClick={() => pick('')} className="w-full flex items-center justify-between gap-2 px-4 py-2 text-sm text-left text-slate-500 hover:bg-slate-50 cursor-pointer">
                  <span>{emptyLabel}</span>{!value && <Check size={14} />}
                </button>
              </li>
            )}
            {shown.map((o) => {
              const on = String(o.value) === String(value);
              return (
                <li key={o.value} role="option" aria-selected={on}>
                  <button type="button" onClick={() => pick(o.value)} className={`w-full flex items-center justify-between gap-2 px-4 py-2 text-sm text-left font-semibold hover:bg-slate-50 cursor-pointer ${on ? 'bg-slate-50 text-slate-900' : 'text-slate-700'}`}>
                    <span className="break-words min-w-0">{o.label}</span>{on && <Check size={14} className="flex-shrink-0" />}
                  </button>
                </li>
              );
            })}
            {shown.length === 0 && <li className="px-4 py-3 text-sm text-slate-400" data-testid={testId ? `${testId}-empty` : undefined}>No match for “{query.trim()}”</li>}
          </ul>
        </div>
      )}
    </div>
  );
};

export default SearchableSelect;
