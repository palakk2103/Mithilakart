import SearchInput from '../../../../shared/components/SearchInput';
import React, { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { Star, Plus, Trash2, ArrowUp, ArrowDown, Search, X, Loader2, Info } from 'lucide-react';
import { featuredApi, productsApi } from '../../services/api';
import { extractList, mapFeaturedProduct } from '../../utils/mappers';
import SearchActions from '../../../../shared/components/SearchActions';

/**
 * Featured products (shown on the customer "All Offers" page, in this order).
 * Every change here is live straight away — there is no draft / publish step.
 */
const FeaturedProducts = () => {
  const [featured, setFeatured] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('');
  const [picking, setPicking] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [busy, setBusy] = useState(null);

  const load = useCallback(async () => {
    const { data, error } = await featuredApi.getAll();
    if (!error && data) {
      const products = extractList(data.products || []);
      const rows = extractList(data.featured || data);
      const productById = new Map(products.map((p) => [String(p._id || p.id), p]));
      setFeatured(rows
        .map((row) => ({
          ...mapFeaturedProduct(productById.get(String(row.productId)) || row.product || row),
          productId: String(row.productId),
          featuredId: String(row._id || row.id),
          sortOrder: row.sortOrder ?? 0,
        }))
        .filter((item) => item.name));
    } else {
      setFeatured([]);
      if (error) toast.error(error);
    }
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  // Product search for "Add to collection".
  useEffect(() => {
    if (!picking || query.trim().length < 2) { setResults([]); return undefined; }
    const timer = setTimeout(async () => {
      const { data } = await productsApi.getAll({ search: query.trim(), limit: 10 });
      setResults(extractList(data).map((p) => ({ ...mapFeaturedProduct(p), productId: String(p._id || p.id) })));
    }, 300);
    return () => clearTimeout(timer);
  }, [query, picking]);

  const add = async (product) => {
    if (featured.some((f) => f.productId === product.productId)) { toast.error('Already featured'); return; }
    setBusy(product.productId);
    const { error } = await featuredApi.create({ productId: product.productId, sortOrder: featured.length });
    setBusy(null);
    if (error) { toast.error(error); return; }
    toast.success(`${product.name} featured`);
    setQuery(''); setResults([]); setPicking(false);
    load();
  };

  const remove = async (item) => {
    if (!window.confirm(`Remove "${item.name}" from featured products?`)) return;
    setBusy(item.featuredId);
    const { error } = await featuredApi.delete(item.featuredId);
    setBusy(null);
    if (error) { toast.error(error); return; }
    toast.success('Removed');
    load();
  };

  // Swap with the neighbour and save both positions.
  const move = async (index, dir) => {
    const other = index + dir;
    if (other < 0 || other >= featured.length) return;
    const next = [...featured];
    [next[index], next[other]] = [next[other], next[index]];
    setFeatured(next);
    setBusy(next[other].featuredId);
    const results = await Promise.all([
      featuredApi.create({ productId: next[index].productId, sortOrder: index }),
      featuredApi.create({ productId: next[other].productId, sortOrder: other }),
    ]);
    setBusy(null);
    if (results.some((r) => r.error)) { toast.error('Could not save the new order'); load(); }
  };

  const shown = featured.filter((f) => !filter.trim() || `${f.name} ${f.category}`.toLowerCase().includes(filter.trim().toLowerCase()));

  return (
    <div className="space-y-6 pb-20 animate-in fade-in duration-700">
      <div className="flex flex-col gap-4 sm:flex-row sm:justify-between sm:items-end">
        <div>
          <h1 className="text-2xl sm:text-3xl lg:text-4xl break-words font-semibold text-slate-900 tracking-tight font-montserrat uppercase">Curation Hub</h1>
          <p className="text-slate-500 font-medium mt-1 font-raleway">Featured products shown on the customer “All Offers” page, in this order.</p>
        </div>
        <button type="button" onClick={() => setPicking(true)} className="flex items-center justify-center gap-2 px-6 py-3 bg-blue-500 text-white rounded-xl text-xs font-black uppercase tracking-widest shadow-lg shadow-blue-100 hover:scale-105 transition-all">
          <Plus size={16} />
          Add to Collection
        </button>
      </div>

      {picking && (
        <div className="bg-white rounded-3xl border border-blue-100 shadow-sm p-5 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-sm font-black text-slate-900 uppercase tracking-widest">Add a product</h3>
            <button type="button" aria-label="Close" onClick={() => { setPicking(false); setQuery(''); }} className="p-2 rounded-lg text-slate-400 hover:bg-slate-100"><X size={18} /></button>
          </div>
          <div className="relative">
            <Search size={16} className="absolute left-3 top-3.5 text-slate-400" />
            <input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Type at least 2 letters of a product name…" className="w-full bg-slate-50 border border-slate-200 rounded-xl py-3 pl-9 pr-16 text-sm font-semibold outline-none focus:border-blue-500" />
            <SearchActions value={query} onChange={setQuery} className="absolute right-1 top-1/2 -translate-y-1/2" />
          </div>
          {results.length > 0 && (
            <ul className="divide-y divide-slate-50 border border-slate-100 rounded-xl max-h-72 overflow-auto">
              {results.map((p) => (
                <li key={p.productId} className="flex items-center gap-3 p-3">
                  <img src={p.img} alt="" className="w-10 h-10 rounded-lg object-cover bg-slate-50 flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-slate-900 truncate">{p.name}</p>
                    <p className="text-[11px] text-slate-400 font-semibold truncate">{p.category} • {p.price}</p>
                  </div>
                  <button type="button" disabled={busy === p.productId} onClick={() => add(p)} className="px-3 py-2 rounded-lg bg-blue-600 text-white text-xs font-bold disabled:opacity-50 flex-shrink-0">Add</button>
                </li>
              ))}
            </ul>
          )}
          {query.trim().length >= 2 && !results.length && <p className="text-xs font-semibold text-slate-400">No matching product.</p>}
        </div>
      )}

      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-amber-50 text-amber-500 rounded-lg shadow-inner"><Star size={18} fill="currentColor" /></div>
          <h3 className="text-sm font-black text-slate-900 font-montserrat uppercase tracking-widest">Featured Selection ({featured.length})</h3>
        </div>
        <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-50">
            <SearchInput type="text" placeholder="Search featured products..." value={filter} onChange={(e) => setFilter(e.target.value)} />
          </div>
          <div className="divide-y divide-slate-50">
            {loading ? (
              <div className="p-8 flex justify-center text-slate-400"><Loader2 className="animate-spin" /></div>
            ) : shown.length === 0 ? (
              <div className="p-8 text-center text-slate-400 text-sm font-bold">{featured.length ? 'No match' : 'No featured products yet — use “Add to Collection”.'}</div>
            ) : shown.map((item) => {
              const index = featured.indexOf(item);
              return (
                <div key={item.featuredId} className="p-4 flex items-center gap-3 sm:gap-4">
                  <div className="flex flex-col gap-1 flex-shrink-0">
                    <button type="button" aria-label={`Move ${item.name} up`} disabled={index === 0 || Boolean(busy) || Boolean(filter)} onClick={() => move(index, -1)} className="p-1 rounded text-slate-400 hover:bg-slate-100 disabled:opacity-30"><ArrowUp size={14} /></button>
                    <button type="button" aria-label={`Move ${item.name} down`} disabled={index === featured.length - 1 || Boolean(busy) || Boolean(filter)} onClick={() => move(index, 1)} className="p-1 rounded text-slate-400 hover:bg-slate-100 disabled:opacity-30"><ArrowDown size={14} /></button>
                  </div>
                  <div className="w-14 h-14 bg-slate-50 rounded-xl border border-slate-100 overflow-hidden flex-shrink-0">
                    <img src={item.img} alt={item.name} className="w-full h-full object-cover" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-black text-slate-900 font-montserrat leading-tight truncate">{item.name}</p>
                    <p className="text-[11px] text-slate-400 font-bold uppercase tracking-wide mt-1 truncate">{item.category} • {item.price}</p>
                  </div>
                  <button type="button" aria-label={`Remove ${item.name}`} disabled={busy === item.featuredId} onClick={() => remove(item)} className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all disabled:opacity-40 flex-shrink-0">
                    <Trash2 size={16} />
                  </button>
                </div>
              );
            })}
          </div>
          <div className="p-4 bg-slate-50/50 flex items-center justify-center gap-2 border-t border-slate-100 text-[11px] font-bold text-slate-500">
            <Info size={14} /> Changes are live straight away. Use the arrows to change the order.
          </div>
        </div>
      </div>
    </div>
  );
};

export default FeaturedProducts;
