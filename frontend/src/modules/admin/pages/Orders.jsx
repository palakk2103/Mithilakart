import SearchInput from '../../../shared/components/SearchInput';
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { exportVisibleTable } from '../utils/exportTable';
import Pagination from '../components/ui/Pagination';
import { ordersApi } from '../services/api';
import { extractList, mapOrder } from '../utils/mappers';
import { 
  Search, Filter, ChevronRight, Eye, 
  Package, Truck, CheckCircle2, Clock, 
  XCircle, AlertCircle, MoreVertical,
  Download, Calendar
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';


import DispatchDelayTimer from '../../../shared/components/DispatchDelayTimer';
import { getDispatchSlaInfo } from '../../../shared/utils/dispatchDelayUtils';

const StatusBadge = ({ status }) => {
  const styles = {
    'Pending': 'bg-amber-50 text-amber-600 border-amber-100',
    'Confirmed': 'bg-blue-50 text-blue-600 border-blue-100',
    'Packed': 'bg-indigo-50 text-indigo-600 border-indigo-100',
    'Shipped': 'bg-violet-50 text-violet-600 border-violet-100',
    'Out for Delivery': 'bg-purple-50 text-purple-600 border-purple-100',
    'Delivered': 'bg-green-50 text-green-600 border-green-100',
    'Returned': 'bg-orange-50 text-orange-600 border-orange-100',
    'Refunded': 'bg-teal-50 text-teal-600 border-teal-100',
    'Cancelled': 'bg-red-50 text-red-600 border-red-100',
    'Delayed Dispatch': 'bg-red-100 text-red-700 border-red-300 font-bold',
  };
  return (
    <span className={`px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-widest border ${styles[status] || styles['Pending']}`}>
      {status}
    </span>
  );
};

const Orders = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [ordersList, setOrdersList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      // The API pages at 100; walk the pages so older orders are not left out (cap 2,000).
      const all = [];
      let apiError = null;
      for (let page = 1; page <= 20; page += 1) {
        const res = await ordersApi.getAll({ page, limit: 100 });
        if (cancelled) return;
        if (res.error) { apiError = res.error; break; }
        const items = extractList(res.data);
        all.push(...items);
        const totalPages = res.data?.meta?.totalPages ?? res.data?.pagination?.totalPages;
        if (items.length < 100 || (totalPages && page >= totalPages)) break;
      }
      if (apiError && !all.length) {
        setError(apiError);
        setOrdersList([]);
      } else {
        setError(null);
        setOrdersList(all.map((o) => mapOrder(o)));
      }
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, []);

  const tabs = ['All', 'Pending', 'Confirmed', 'Packed', 'Delayed Dispatch', 'Shipped', 'Out for Delivery', 'Delivered', 'Returned', 'Refunded', 'Cancelled'];

  const filteredOrders = ordersList.filter(order => {
    let matchesTab = activeTab === 'All' || order.status === activeTab;
    if (activeTab === 'Delayed Dispatch') {
      const sla = getDispatchSlaInfo(order);
      matchesTab = sla.isPending && (sla.dispatchState === 'delayed' || sla.dispatchState === 'escalated');
    }
    const matchesSearch = String(order.id || '').toLowerCase().includes(searchQuery.toLowerCase()) || 
                         String(order.customer || '').toLowerCase().includes(searchQuery.toLowerCase());
    return matchesTab && matchesSearch;
  });

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-semibold text-slate-900 tracking-tight font-montserrat uppercase">Orders Hub</h1>
          <p className="text-slate-500 text-sm sm:text-base font-medium mt-1 font-raleway">Centralized tracking and lifecycle management for platform sales.</p>
        </div>
        <div className="flex flex-wrap gap-3 w-full sm:w-auto">
          <button type="button" onClick={() => exportVisibleTable('orders')} className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-5 py-2.5 bg-white border border-slate-200 text-slate-700 rounded-xl text-sm font-bold hover:bg-slate-50 transition-all shadow-sm">
            <Download size={16} />
            Export CSV
          </button>
        </div>
      </div>

      {/* Stats Quick View */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          // From the loaded orders (these used to be fixed demo numbers).
          { label: 'Total Sales', value: '₹' + Math.round(ordersList.filter((o) => !/cancel/i.test(o.status)).reduce((s, o) => s + (Number(o.total) || 0), 0)).toLocaleString('en-IN'), icon: DollarSign, color: 'text-blue-600', bg: 'bg-blue-50' },
          { label: 'New Orders', value: String(ordersList.filter((o) => /^(pending|confirmed)$/i.test(o.status)).length), icon: ShoppingBag, color: 'text-amber-600', bg: 'bg-amber-50' },
          { label: 'In Transit', value: String(ordersList.filter((o) => /shipped|out for delivery|in transit/i.test(o.status)).length), icon: Truck, color: 'text-indigo-600', bg: 'bg-indigo-50' },
          { label: 'Cancelled', value: String(ordersList.filter((o) => /cancel/i.test(o.status)).length), icon: AlertCircle, color: 'text-red-600', bg: 'bg-red-50' },
        ].map((stat, i) => (
          <div key={i} className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-4">
            <div className={`w-12 h-12 ${stat.bg} ${stat.color} rounded-xl flex items-center justify-center shadow-inner`}>
              {React.createElement(stat.icon || Package, { size: 24 })}
            </div>
            <div>
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1.5">{stat.label}</p>
              <p className="text-xl font-black text-slate-900 font-roboto">{stat.value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Filters & Table */}
      <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="p-6 border-b border-slate-50 space-y-4">
          <div className="flex flex-wrap gap-2">
            {tabs.map(tab => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`px-6 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${
                  activeTab === tab 
                  ? 'bg-blue-500 text-white shadow-lg shadow-blue-100' 
                  : 'bg-slate-50 text-slate-400 hover:bg-slate-100'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row gap-4">
            <SearchInput 
              type="text" 
              placeholder="Search orders by order ID or customer name..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-slate-50/50 text-[10px] font-black text-slate-400 uppercase tracking-widest">
                <th className="px-6 py-4">Order ID</th>
                <th className="px-6 py-4">Customer</th>
                <th className="px-6 py-4">Total</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4">Payment</th>
                <th className="px-6 py-4">Date</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              <AnimatePresence>
                {filteredOrders.slice((page - 1) * pageSize, page * pageSize).map((order, i) => (
                  <motion.tr 
                    key={order.id}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ delay: i * 0.05 }}
                    className="group hover:bg-slate-50/50 transition-colors"
                  >
                    <td className="px-6 py-5">
                      <span className="text-xs font-black text-blue-600 font-roboto">{order.id}</span>
                    </td>
                    <td className="px-6 py-5">
                      <div>
                        <p className="text-sm font-bold text-slate-900">{order.customer}</p>
                        <p className="text-[10px] text-slate-400 font-bold uppercase tracking-tighter">{order.email}</p>
                      </div>
                    </td>
                    <td className="px-6 py-5">
                      <p className="text-sm font-black text-slate-900 font-roboto">₹{order.total.toLocaleString()}</p>
                      <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">{order.items} Items</p>
                    </td>
                    <td className="px-6 py-5">
                      {(() => {
                        const sla = getDispatchSlaInfo(order);
                        const isDelayed = sla.isPending && (sla.dispatchState === 'delayed' || sla.dispatchState === 'escalated');
                        return (
                          <div className="flex flex-col items-start gap-1">
                            <StatusBadge status={isDelayed ? 'Delayed Dispatch' : order.status} />
                            <DispatchDelayTimer order={order} size="sm" />
                          </div>
                        );
                      })()}
                    </td>
                    <td className="px-6 py-5">
                      <span className={`text-[10px] font-black uppercase tracking-widest ${order.payment === 'Paid' ? 'text-green-500' : 'text-slate-400'}`}>
                        {order.payment}
                      </span>
                    </td>
                    <td className="px-6 py-5">
                      <div className="flex items-center gap-1.5 text-slate-500 text-[11px] font-bold">
                        <Calendar size={12} className="text-slate-300" />
                        {order.date}
                      </div>
                    </td>
                    <td className="px-6 py-5 text-right">
                      <div className="flex justify-end gap-2">
                        <button type="button" aria-label={`View order ${order.id}`} onClick={() => navigate(`/admin/orders/${order.mongoId}`)} disabled={!order.mongoId} className="p-2 bg-slate-50 text-slate-400 rounded-lg hover:bg-blue-50 hover:text-blue-500 transition-all disabled:opacity-40">
                          <Eye size={16} />
                        </button>
                      </div>
                    </td>
                  </motion.tr>
                ))}
              </AnimatePresence>
            </tbody>
          </table>
        </div>
        <Pagination
          currentPage={page}
          totalPages={Math.max(1, Math.ceil(filteredOrders.length / pageSize))}
          totalItems={filteredOrders.length}
          itemsPerPage={pageSize}
          onPageChange={setPage}
          onItemsPerPageChange={(n) => { setPageSize(n); setPage(1); }}
        />
      </div>
    </div>
  );
};

// Import needed icons that might be missing from list but used
const DollarSign = (props) => <svg {...props} xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="1" x2="12" y2="23"></line><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path></svg>;
const ShoppingBag = (props) => <svg {...props} xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"></path><path d="M3 6h18"></path><path d="M16 10a4 4 0 0 1-8 0"></path></svg>;

export default Orders;
