import React, { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { Zap, XCircle, Trash2, Edit2, ShoppingBag, Users, Timer, Search, Loader2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { flashSalesApi, productsApi } from '../../services/api';
import { extractList, mapFlashSale, formatCurrency } from '../../utils/mappers';
import PriceTag from '../../../user/components/common/PriceTag';
import SearchActions from '../../../../shared/components/SearchActions';

const STATUS_STYLE = {
  Live: 'bg-red-50 text-red-600 border-red-100 animate-pulse',
  Scheduled: 'bg-blue-50 text-blue-600 border-blue-100',
  Paused: 'bg-amber-50 text-amber-600 border-amber-100',
  Completed: 'bg-slate-50 text-slate-400 border-slate-100',
};
const StatusBadge = ({ status }) => (
  <span className={`px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-widest border ${STATUS_STYLE[status] || STATUS_STYLE.Scheduled}`}>{status}</span>
);

// <input type="datetime-local"> wants local "YYYY-MM-DDTHH:mm".
const toLocalInput = (d) => {
  if (!d) return '';
  const date = new Date(d);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};
const emptyForm = () => ({ id: null, title: '', description: '', startsAt: '', endsAt: '', isActive: true });

const inputCls = 'w-full bg-slate-50 border border-slate-100 rounded-xl py-3.5 px-4 text-sm font-bold focus:ring-4 focus:ring-blue-50 outline-none';
const labelCls = 'text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-2';

/** Flash sales: create / edit / delete a sale, and pick its products with their sale prices. */
const FlashSale = () => {
  const [sales, setSales] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(null); // null = panel closed
  const [saving, setSaving] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [prices, setPrices] = useState({}); // productId -> sale price being typed

  const load = useCallback(async () => {
    const { data, error } = await flashSalesApi.getAll();
    setSales(error ? [] : extractList(data).map(mapFlashSale));
    if (error) toast.error(error);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const editing = form?.id ? sales.find((s) => s.id === form.id) : null;

  useEffect(() => {
    if (!form?.id || query.trim().length < 2) { setResults([]); return undefined; }
    const timer = setTimeout(async () => {
      const { data } = await productsApi.getAll({ search: query.trim(), limit: 8 });
      setResults(extractList(data).map((p) => ({ id: String(p._id || p.id), name: p.title || p.name || 'Product', price: Number(p.price ?? p.sellingPrice ?? 0) })));
    }, 300);
    return () => clearTimeout(timer);
  }, [query, form?.id]);

  const openNew = () => { setForm(emptyForm()); setQuery(''); };
  const openEdit = (sale) => {
    setForm({ id: sale.id, title: sale.title, description: sale.description, startsAt: toLocalInput(sale.startsAt), endsAt: toLocalInput(sale.endsAt), isActive: sale.isActive });
    setQuery('');
  };
  const close = () => { setForm(null); setQuery(''); setResults([]); };

  const save = async () => {
    if (!form.title.trim()) return toast.error('Give the sale a name');
    if (!form.startsAt || !form.endsAt) return toast.error('Choose start and end time');
    if (new Date(form.endsAt) <= new Date(form.startsAt)) return toast.error('End time must be after the start time');
    const body = {
      title: form.title.trim(),
      ...(form.description.trim() ? { description: form.description.trim() } : (form.id ? { description: '' } : {})),
      startsAt: new Date(form.startsAt).toISOString(),
      endsAt: new Date(form.endsAt).toISOString(),
      isActive: form.isActive,
    };
    setSaving(true);
    const { data, error } = form.id ? await flashSalesApi.update(form.id, body) : await flashSalesApi.create(body);
    setSaving(false);
    if (error) return toast.error(error);
    toast.success(form.id ? 'Sale updated' : 'Sale created — now add its products');
    await load();
    // A new sale stays open so its products can be added straight away.
    if (!form.id) setForm((f) => ({ ...f, id: String(data?._id || data?.id || '') || null }));
    return undefined;
  };

  const remove = async (sale) => {
    if (!window.confirm(`Delete the flash sale "${sale.name}"? Its prices stop applying straight away.`)) return;
    const { error } = await flashSalesApi.delete(sale.id);
    if (error) { toast.error(error); return; }
    toast.success('Sale deleted');
    if (form?.id === sale.id) close();
    load();
  };

  const addProduct = async (product) => {
    const salePrice = Number(prices[product.id]);
    if (!(salePrice > 0)) { toast.error('Enter the sale price'); return; }
    if (product.price && salePrice >= product.price) { toast.error(`Sale price must be below ${formatCurrency(product.price)}`); return; }
    const { error } = await flashSalesApi.addProduct(form.id, { productId: product.id, salePrice });
    if (error) { toast.error(error); return; }
    toast.success(`${product.name} added`);
    setPrices((p) => ({ ...p, [product.id]: '' }));
    load();
  };

  const removeProduct = async (item) => {
    const { error } = await flashSalesApi.removeProduct(form.id, item.productId);
    if (error) { toast.error(error); return; }
    toast.success('Removed from the sale');
    load();
  };

  const liveSale = sales.find((s) => s.status === 'Live');

  return (
    <div className="space-y-6 pb-20 animate-in fade-in duration-700">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-semibold text-slate-900 tracking-tight font-montserrat uppercase">Flash Sales</h1>
          <p className="text-slate-500 text-sm sm:text-base font-medium mt-1 font-raleway">Limited-time prices. Products in a live sale show on “Today’s Special Deals”.</p>
        </div>
        <button type="button" onClick={openNew} className="w-full sm:w-auto flex items-center justify-center gap-2 px-6 py-3 bg-red-600 text-white rounded-xl text-xs font-black uppercase tracking-widest shadow-lg shadow-red-100 hover:scale-105 active:scale-95 transition-all">
          <Zap size={16} fill="white" />
          Launch New Sale
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          { label: 'Live Sales', value: sales.filter((s) => s.status === 'Live').length, icon: Timer, color: 'text-red-500', bg: 'bg-red-50' },
          { label: 'Products On Sale', value: sales.filter((s) => s.status === 'Live').reduce((sum, s) => sum + s.products, 0), icon: ShoppingBag, color: 'text-blue-500', bg: 'bg-blue-50' },
          { label: 'Scheduled', value: sales.filter((s) => s.status === 'Scheduled').length, icon: Users, color: 'text-indigo-500', bg: 'bg-indigo-50' },
        ].map((stat) => (
          <div key={stat.label} className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-4">
            <div className={`w-12 h-12 ${stat.bg} ${stat.color} rounded-xl flex items-center justify-center shadow-inner flex-shrink-0`}><stat.icon size={24} /></div>
            <div>
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1.5">{stat.label}</p>
              <p className="text-2xl font-black text-slate-900 font-roboto leading-none">{stat.value}</p>
            </div>
          </div>
        ))}
      </div>

      {liveSale && (
        <div className="bg-slate-900 rounded-3xl p-6 text-white relative overflow-hidden flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="absolute -right-10 -bottom-10 opacity-10"><Zap size={200} /></div>
          <div className="relative z-10 min-w-0">
            <div className="flex items-center gap-3">
              <div className="w-3 h-3 rounded-full bg-red-500 animate-ping flex-shrink-0" />
              <h3 className="text-xl font-black font-montserrat uppercase tracking-tight break-words">{liveSale.name} is Live</h3>
            </div>
            <p className="text-xs opacity-60 mt-2 font-medium">Ends {liveSale.end} • {liveSale.products} products included</p>
          </div>
          <button type="button" onClick={() => openEdit(liveSale)} className="relative z-10 px-6 py-3 bg-white/10 hover:bg-white/20 backdrop-blur-md rounded-xl text-[10px] font-black uppercase tracking-widest transition-all">
            Manage live sale
          </button>
        </div>
      )}

      <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left">
            <thead>
              <tr className="bg-slate-50/50 text-[10px] font-black text-slate-400 uppercase tracking-widest">
                <th className="px-6 py-4">Event Name</th>
                <th className="px-6 py-4">Timing</th>
                <th className="px-6 py-4">Products</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50 text-sm">
              {loading ? (
                <tr><td colSpan={5} className="px-6 py-12 text-center text-slate-400 text-sm font-bold">Loading flash sales...</td></tr>
              ) : sales.length === 0 ? (
                <tr><td colSpan={5} className="px-6 py-12 text-center text-slate-400 text-sm font-bold">No flash sales yet — use “Launch New Sale”.</td></tr>
              ) : sales.map((sale) => (
                <tr key={sale.id} className="hover:bg-slate-50/50 transition-colors">
                  <td className="px-6 py-5">
                    <p className="font-black text-slate-900 font-montserrat leading-tight uppercase tracking-tight">{sale.name}</p>
                    <p className="text-[10px] text-red-500 font-black mt-1 uppercase tracking-widest">{sale.discount}</p>
                  </td>
                  <td className="px-6 py-5">
                    <div className="space-y-1 text-[11px] font-bold">
                      <div className="flex items-center gap-2 text-slate-700"><span className="w-1.5 h-1.5 rounded-full bg-green-500" />{sale.start}</div>
                      <div className="flex items-center gap-2 text-slate-400"><span className="w-1.5 h-1.5 rounded-full bg-red-500" />{sale.end}</div>
                    </div>
                  </td>
                  <td className="px-6 py-5">
                    <span className="px-3 py-1 bg-slate-50 text-slate-600 rounded-lg text-[10px] font-black border border-slate-100">{sale.products} products</span>
                  </td>
                  <td className="px-6 py-5"><StatusBadge status={sale.status} /></td>
                  <td className="px-6 py-5 text-right">
                    <div className="flex justify-end gap-2">
                      <button type="button" aria-label={`Edit ${sale.name}`} onClick={() => openEdit(sale)} className="p-2 bg-slate-50 text-slate-500 rounded-lg hover:bg-blue-50 hover:text-blue-500 transition-all"><Edit2 size={16} /></button>
                      <button type="button" aria-label={`Delete ${sale.name}`} onClick={() => remove(sale)} className="p-2 bg-slate-50 text-slate-500 rounded-lg hover:bg-red-50 hover:text-red-500 transition-all"><Trash2 size={16} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <AnimatePresence>
        {form && (
          <div className="fixed inset-0 z-[100] flex items-center justify-end p-2 sm:p-4 bg-slate-900/40 backdrop-blur-sm">
            <motion.div initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} className="w-full max-w-md bg-white h-full rounded-[28px] shadow-2xl p-6 sm:p-8 flex flex-col">
              <div className="flex justify-between items-center gap-3 mb-6">
                <h2 className="text-lg sm:text-xl font-black text-slate-900 font-montserrat uppercase">{form.id ? 'Edit Flash Sale' : 'New Flash Sale'}</h2>
                <button type="button" aria-label="Close" onClick={close} className="w-10 h-10 bg-slate-50 rounded-xl flex items-center justify-center text-slate-400 hover:text-slate-900 transition-all flex-shrink-0"><XCircle size={20} /></button>
              </div>

              <div className="flex-1 space-y-5 overflow-y-auto no-scrollbar pb-6">
                <div><label className={labelCls} htmlFor="fs-title">Event name</label><input id="fs-title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Early Bird Special" className={inputCls} /></div>
                <div><label className={labelCls} htmlFor="fs-desc">Offer label (shown on the sale)</label><input id="fs-desc" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="e.g. Up to 40% off" className={inputCls} /></div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div><label className={labelCls} htmlFor="fs-start">Start time</label><input id="fs-start" type="datetime-local" value={form.startsAt} onChange={(e) => setForm({ ...form, startsAt: e.target.value })} className={inputCls} /></div>
                  <div><label className={labelCls} htmlFor="fs-end">End time</label><input id="fs-end" type="datetime-local" value={form.endsAt} onChange={(e) => setForm({ ...form, endsAt: e.target.value })} className={inputCls} /></div>
                </div>
                <label className="flex items-center gap-3 text-sm font-bold text-slate-700"><input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} className="w-4 h-4 accent-red-600" /> Active (untick to pause)</label>

                {form.id ? (
                  <div className="space-y-3 pt-2 border-t border-slate-100">
                    <p className={labelCls}>Products in this sale ({editing?.items.length || 0})</p>
                    {(editing?.items || []).map((item) => (
                      <div key={item.productId} className="flex items-center gap-3 p-3 rounded-xl bg-slate-50">
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-bold text-slate-900 truncate">{item.name}</p>
                          <div><PriceTag price={item.salePrice} mrp={item.price} size="xs" plainClass="font-semibold text-slate-500" badge /></div>
                        </div>
                        <button type="button" aria-label={`Remove ${item.name}`} onClick={() => removeProduct(item)} className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg"><Trash2 size={15} /></button>
                      </div>
                    ))}
                    <div className="relative">
                      <Search size={15} className="absolute left-3 top-3.5 text-slate-400" />
                      <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search a product to add…" className={`${inputCls} pl-9 pr-16`} />
                      <SearchActions value={query} onChange={setQuery} className="absolute right-1 top-1/2 -translate-y-1/2" />
                    </div>
                    {results.map((p) => (
                      <div key={p.id} className="flex items-center gap-2 p-3 rounded-xl border border-slate-100">
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-bold text-slate-900 truncate">{p.name}</p>
                          <p className="text-[11px] font-semibold text-slate-400">Now {formatCurrency(p.price)}</p>
                        </div>
                        <input type="number" min="1" aria-label={`Sale price for ${p.name}`} placeholder="₹ sale" value={prices[p.id] ?? ''} onChange={(e) => setPrices({ ...prices, [p.id]: e.target.value })} className="w-24 bg-slate-50 border border-slate-200 rounded-lg py-2 px-2 text-sm font-bold outline-none" />
                        <button type="button" onClick={() => addProduct(p)} className="px-3 py-2 rounded-lg bg-red-600 text-white text-xs font-bold flex-shrink-0">Add</button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs font-semibold text-slate-400 flex items-center gap-2"><ShoppingBag size={14} /> Save the sale first, then add its products.</p>
                )}
              </div>

              <div className="pt-5 border-t border-slate-50 flex gap-3">
                <button type="button" onClick={close} className="flex-1 py-4 bg-slate-50 text-slate-500 rounded-xl text-[10px] font-black uppercase tracking-widest">{form.id ? 'Done' : 'Discard'}</button>
                <button type="button" onClick={save} disabled={saving} className="flex-1 py-4 bg-red-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest shadow-lg shadow-red-100 active:scale-95 transition-all disabled:opacity-50 flex items-center justify-center gap-2">
                  {saving && <Loader2 size={14} className="animate-spin" />}{form.id ? 'Save changes' : 'Schedule Sale'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default FlashSale;
