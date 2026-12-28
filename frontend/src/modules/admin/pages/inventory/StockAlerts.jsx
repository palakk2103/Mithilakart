import { exportVisibleTable } from '../../utils/exportTable';
import toast from 'react-hot-toast';
import React, { useState, useEffect } from 'react';
import { 
  AlertTriangle, Search, Filter, MoreVertical, 
  RefreshCcw, Package, AlertCircle, TrendingDown,
  ShoppingBag, ChevronRight
} from 'lucide-react';
import { motion } from 'framer-motion';
import Pagination from '../../components/ui/Pagination';
import SearchInput from '../../../../shared/components/SearchInput';
import CustomerStockRequests from './CustomerStockRequests';
import { reportsApi, productsApi } from '../../services/api';
import { extractList, mapStockAlert } from '../../utils/mappers';

const StockAlerts = () => {
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [busyId, setBusyId] = useState(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);

  // Set a product's stock (e.g. after the vendor restocks).
  const restock = async (item) => {
    const input = window.prompt(`New stock for "${item.name}" (now ${item.stock} units):`, String(Math.max(item.threshold * 2, 10)));
    if (input === null) return;
    const stock = Math.floor(Number(input));
    if (!Number.isFinite(stock) || stock < 0) { toast.error('Enter a whole number of units'); return; }
    setBusyId(item.id);
    const { error } = await productsApi.update(item.id, { stock });
    setBusyId(null);
    if (error) { toast.error(error); return; }
    toast.success(`${item.name}: stock set to ${stock}`);
    setAlerts((rows) => rows
      .map((r) => (r.id === item.id ? { ...r, stock } : r))
      .filter((r) => r.stock <= r.threshold));
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      const { data, error } = await reportsApi.getInventoryReport({ lowStock: true });
      if (cancelled) return;
      if (!error) {
        const rows = extractList(data.items || data.products || data);
        setAlerts(rows.map(mapStockAlert));
      } else {
        setAlerts([]);
      }
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, []);

  const filteredAlerts = alerts.filter((item) => (statusFilter === 'All' || item.status === statusFilter)
    && (!search.trim() || `${item.name} ${item.vendor} ${item.category}`.toLowerCase().includes(search.trim().toLowerCase())));
  const pagedAlerts = filteredAlerts.slice((page - 1) * pageSize, page * pageSize);

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter]);

  const handleBulkRestock = async () => {
    if (!filteredAlerts.length) {
      toast.error('No alerts in the current view to restock');
      return;
    }
    const input = window.prompt(`Bulk restock ${filteredAlerts.length} visible item(s). Enter new stock quantity:`, '25');
    if (input === null) return;
    const stock = Math.floor(Number(input));
    if (!Number.isFinite(stock) || stock < 0) {
      toast.error('Enter a whole number of units');
      return;
    }
    setBulkBusy(true);
    let updated = 0;
    for (const item of filteredAlerts) {
      const { error } = await productsApi.update(item.id, { stock });
      if (!error) updated += 1;
    }
    setBulkBusy(false);
    if (updated === 0) {
      toast.error('Could not restock items');
      return;
    }
    toast.success(`Restocked ${updated} item(s) to ${stock} units`);
    setAlerts((rows) => rows
      .map((r) => (filteredAlerts.some((f) => f.id === r.id) ? { ...r, stock } : r))
      .filter((r) => r.stock <= r.threshold));
  };

  const outOfStock = alerts.filter((item) => item.status === 'Out of Stock').length;
  const critical = alerts.filter((item) => item.status === 'Critical').length;
  const low = alerts.filter((item) => item.status === 'Low').length;

  const StatusBadge = ({ status }) => {
    const styles = {
      'Critical': 'bg-red-50 text-red-600 border-red-100',
      'Low': 'bg-amber-50 text-amber-600 border-amber-100',
      'Out of Stock': 'bg-slate-900 text-white border-slate-900',
    };
    return (
      <span className={`px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-widest border ${styles[status]}`}>
        {status}
      </span>
    );
  };

  return (
    <div className="space-y-6 pb-20 animate-in fade-in duration-700">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-semibold text-slate-900 tracking-tight font-montserrat uppercase">Inventory Alerts</h1>
          <p className="text-slate-500 text-sm sm:text-base font-medium mt-1 font-raleway">Monitor low-stock items and prevent out-of-stock situations.</p>
        </div>
        <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
          <button type="button" disabled={bulkBusy || filteredAlerts.length === 0} onClick={handleBulkRestock} className="w-full sm:w-auto flex items-center justify-center gap-2 px-6 py-3 bg-slate-900 text-white rounded-xl text-xs font-black uppercase tracking-widest shadow-lg disabled:opacity-50 hover:scale-105 transition-all">
            <Package size={16} />
            {bulkBusy ? 'Restocking...' : 'Bulk Restock'}
          </button>
          <button type="button" onClick={() => exportVisibleTable('stock-alerts')} className="w-full sm:w-auto flex items-center justify-center gap-2 px-6 py-3 bg-blue-500 text-white rounded-xl text-xs font-black uppercase tracking-widest shadow-lg shadow-blue-100 hover:scale-105 transition-all">
            <RefreshCcw size={16} />
            Export list
          </button>
        </div>
      </div>

      {/* Stats row */}
      <CustomerStockRequests />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
         {[
           { label: 'Out of Stock', value: String(outOfStock).padStart(2, '0'), icon: AlertCircle, color: 'text-slate-900', bg: 'bg-slate-100' },
           { label: 'Critical Level', value: String(critical).padStart(2, '0'), icon: AlertTriangle, color: 'text-red-500', bg: 'bg-red-50' },
           { label: 'Low Stock Items', value: String(low).padStart(2, '0'), icon: TrendingDown, color: 'text-amber-500', bg: 'bg-amber-50' },
         ].map((stat, i) => (
           <div key={i} className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex items-center gap-5">
              <div className={`w-14 h-14 ${stat.bg} ${stat.color} rounded-2xl flex items-center justify-center shadow-inner`}>
                 <stat.icon size={28} />
              </div>
              <div>
                 <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest leading-none mb-2">{stat.label}</p>
                 <p className="text-2xl font-black text-slate-900 font-roboto leading-none">{stat.value}</p>
              </div>
           </div>
         ))}
      </div>

      {/* Table */}
      <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="p-6 border-b border-slate-50 flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-4">
            <div className="w-full sm:max-w-md">
               <SearchInput type="text" placeholder="Search inventory alerts by product or vendor..." value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
           <div className="flex gap-3 justify-end">
              <label className="flex items-center gap-2 px-4 py-3 bg-slate-50 text-slate-500 rounded-xl border border-slate-100 w-full sm:w-auto">
                 <Filter size={16} />
                 <select aria-label="Filter by status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="bg-transparent text-xs font-black uppercase tracking-widest text-slate-700 outline-none cursor-pointer">
                   {['All', 'Out of Stock', 'Critical', 'Low'].map((s) => <option key={s} value={s}>{s}</option>)}
                 </select>
              </label>
           </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-slate-50/50 text-[10px] font-black text-slate-400 uppercase tracking-widest">
                <th className="px-6 py-4">Product Info</th>
                <th className="px-6 py-4">Vendor</th>
                <th className="px-6 py-4">Current Stock</th>
                <th className="px-6 py-4">Threshold</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-slate-400 text-sm font-bold">Loading inventory alerts...</td>
                </tr>
              ) : pagedAlerts.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-slate-400 text-sm font-bold">No stock alerts found</td>
                </tr>
              ) : pagedAlerts.map((item) => (
                <tr key={item.id} className="group hover:bg-slate-50/50 transition-colors">
                  <td className="px-6 py-5">
                    <div className="flex items-center gap-4">
                       <div className="w-10 h-10 bg-slate-50 rounded-xl flex items-center justify-center text-slate-400 border border-slate-100">
                          <ShoppingBag size={20} />
                       </div>
                       <div>
                          <p className="font-black text-slate-900 font-montserrat uppercase tracking-tight leading-tight">{item.name}</p>
                          <p className="text-[10px] text-slate-400 font-bold uppercase mt-1 tracking-widest">{item.category}</p>
                       </div>
                    </div>
                  </td>
                  <td className="px-6 py-5 font-bold text-slate-600">{item.vendor}</td>
                  <td className="px-6 py-5">
                    <div className="flex items-center gap-2">
                       <div className={`w-2 h-2 rounded-full ${item.stock === 0 ? 'bg-red-500' : 'bg-amber-500'}`} />
                       <span className="font-black text-slate-900 font-roboto">{item.stock} Units</span>
                    </div>
                  </td>
                  <td className="px-6 py-5 font-bold text-slate-400 font-roboto">{item.threshold} Units</td>
                  <td className="px-6 py-5 whitespace-nowrap">
                    <StatusBadge status={item.status} />
                  </td>
                  <td className="px-6 py-5 text-right">
                    <div className="flex justify-end gap-2">
                       <button type="button" disabled={busyId === item.id} onClick={() => restock(item)} className="px-4 py-2 bg-slate-900 text-white rounded-lg text-[10px] font-black uppercase tracking-widest disabled:opacity-50 hover:scale-105 transition-all">
                          Restock
                       </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination
          totalItems={filteredAlerts.length}
          totalPages={Math.max(1, Math.ceil(filteredAlerts.length / pageSize))}
          currentPage={page}
          itemsPerPage={pageSize}
          onPageChange={setPage}
          onItemsPerPageChange={(n) => { setPageSize(n); setPage(1); }}
        />
      </div>
    </div>
  );
};

export default StockAlerts;
