import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { 
  User, Mail, Smartphone, MapPin, 
  ShoppingBag, Star, MessageSquare, Wallet,
  Clock, ArrowLeft, ShieldAlert, CheckCircle2,
  ChevronRight, Calendar, ExternalLink, LayoutGrid, X
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'react-hot-toast';
import { usersApi } from '../../services/api';
import { mapUser, extractList, formatCurrency, formatDate, titleCaseStatus } from '../../utils/mappers';

const CustomerDetail = () => {
  const { userId } = useParams();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('Orders');
  const [customer, setCustomer] = useState(null);
  const [orders, setOrders] = useState([]);
  const [wishlist, setWishlist] = useState([]);
  const [walletBalance, setWalletBalance] = useState(null);
  const [loading, setLoading] = useState(true);
  const [blockLoading, setBlockLoading] = useState(false);
  const [isEditingNote, setIsEditingNote] = useState(false);
  const [adminNote, setAdminNote] = useState('Customer is active. Monitor festive engagement and delivery feedback.');
  const [showCreditModal, setShowCreditModal] = useState(false);
  const [creditAmount, setCreditAmount] = useState('');
  const [creditReason, setCreditReason] = useState('');

  const loadCustomer = useCallback(async () => {
    if (!userId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const [userRes, ordersRes, walletRes] = await Promise.all([
      usersApi.getById(userId),
      usersApi.getOrders(userId),
      usersApi.getWallet(userId),
    ]);
    if (!userRes.error && userRes.data) {
      const rawUser = userRes.data.user || userRes.data;
      setCustomer(mapUser(rawUser));
      setWishlist(Array.isArray(rawUser?.wishlist) ? rawUser.wishlist : []);
    } else {
      setCustomer(null);
      setWishlist([]);
    }
    if (!ordersRes.error && ordersRes.data) {
      const list = extractList(ordersRes.data).map((o) => ({
        mongoId: o._id || o.id,
        id: o.orderNumber || o.orderId || o._id || o.id,
        date: formatDate(o.createdAt || o.date),
        total: typeof o.total === 'number' ? formatCurrency(o.total) : (o.total || formatCurrency(o.totalAmount || 0)),
        status: titleCaseStatus(o.status || 'pending'),
        items: Array.isArray(o.items) ? o.items.length : (o.itemsCount || 1),
      }));
      setOrders(list);
    }
    if (!walletRes.error && walletRes.data) {
      const bal = walletRes.data.balance ?? walletRes.data.wallet?.balance ?? walletRes.data.data?.balance;
      if (typeof bal === 'number') setWalletBalance(bal);
    }
    setLoading(false);
  }, [userId]);

  useEffect(() => {
    loadCustomer();
  }, [loadCustomer]);

  const handleToggleBlock = async () => {
    if (!userId || !customer) return;
    setBlockLoading(true);
    const isBlocked = customer.status === 'Blocked' || customer.status === 'Suspended';
    const { error } = isBlocked ? await usersApi.unblock(userId) : await usersApi.block(userId);
    setBlockLoading(false);
    if (error) {
      toast.error(error);
      return;
    }
    toast.success(isBlocked ? 'Customer account unblocked' : 'Customer account blocked');
    loadCustomer();
  };

  const tabs = ['Orders', 'Wishlist', 'Reviews', 'Support', 'Wallet'];

  const stats = [
    { label: 'Total Orders', value: String(customer?.orders ?? 0), icon: ShoppingBag, color: 'text-blue-500', bg: 'bg-blue-50' },
    { label: 'LTV (Revenue)', value: customer?.totalSpent ?? '₹0', icon: Wallet, color: 'text-green-500', bg: 'bg-green-50' },
    { label: 'Status', value: customer?.status ?? 'Active', icon: Star, color: 'text-amber-500', bg: 'bg-amber-50' },
    { label: 'Member Since', value: customer?.joined ?? '—', icon: Clock, color: 'text-red-500', bg: 'bg-red-50' },
  ];

  if (loading) {
    return (
      <div className="p-12 text-center text-slate-400 text-sm font-bold">Loading customer details...</div>
    );
  }

  return (
    <div className="space-y-6 pb-20 animate-in fade-in duration-700">
      {/* Header */}
      <div className="bg-white p-5 sm:p-8 rounded-3xl border border-slate-100 shadow-sm flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div className="flex items-center gap-4 sm:gap-6 min-w-0 w-full md:w-auto">
           <button type="button" onClick={() => navigate(-1)} className="p-3 bg-slate-50 text-slate-400 rounded-2xl hover:bg-slate-100 transition-all shrink-0">
              <ArrowLeft size={20} />
           </button>
           <div className="flex items-center gap-4 sm:gap-5 min-w-0">
              <div className="w-14 h-14 sm:w-16 sm:h-16 bg-blue-600 text-white rounded-2xl flex items-center justify-center text-2xl font-black shadow-xl shadow-blue-100 uppercase shrink-0">
                 {(customer?.name || 'U').charAt(0)}
              </div>
              <div className="min-w-0">
                 <div className="flex flex-wrap items-center gap-3">
                    <h1 className="text-xl sm:text-2xl font-black text-slate-900 font-montserrat uppercase tracking-tight break-words">{customer?.name || 'Customer'}</h1>
                    <span className={`px-3 py-1 border rounded-full text-[9px] font-black uppercase tracking-widest ${customer?.status === 'Blocked' || customer?.status === 'Suspended' ? 'bg-red-50 text-red-600 border-red-100' : 'bg-green-50 text-green-600 border-green-100'}`}>{customer?.status || 'Active'}</span>
                 </div>
                 <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-1 break-all">Customer ID: #{userId || customer?.id || '—'} • Member since {customer?.joined || '—'}</p>
              </div>
           </div>
        </div>
        <div className="flex flex-wrap gap-3 w-full md:w-auto">
           <button
             type="button"
             disabled={blockLoading}
             onClick={handleToggleBlock}
             className="flex items-center gap-2 px-6 py-3 bg-red-50 text-red-500 border border-red-100 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-red-500 hover:text-white transition-all disabled:opacity-50"
           >
              <ShieldAlert size={16} />
              {customer?.status === 'Blocked' || customer?.status === 'Suspended' ? 'Unblock Account' : 'Block Account'}
           </button>
           <button
             type="button"
             onClick={() => setShowCreditModal(true)}
             className="flex items-center gap-2 px-6 py-3 bg-slate-900 text-white rounded-xl text-[10px] font-black uppercase tracking-widest shadow-xl shadow-slate-100 hover:scale-105 transition-all"
           >
              <Wallet size={16} />
              Add Credit
           </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
         {/* Sidebar: Profile Summary */}
         <div className="lg:col-span-1 space-y-6">
            <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm space-y-6">
               <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-50 pb-4">Contact Information</h3>
               <div className="space-y-4">
                  <div className="flex items-center gap-4">
                     <div className="w-10 h-10 bg-blue-50 text-blue-600 rounded-xl flex items-center justify-center border border-blue-100 font-black text-[10px]">ID</div>
                     <div>
                        <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Customer ID</p>
                        <p className="text-xs font-black text-slate-900 mt-0.5 tracking-wider">{customer?.customerId || '—'}</p>
                     </div>
                  </div>
                  <div className="flex items-center gap-4">
                     <div className="w-10 h-10 bg-slate-50 text-slate-400 rounded-xl flex items-center justify-center border border-slate-100">
                        <Mail size={18} />
                     </div>
                     <div className="min-w-0">
                        <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Email Address</p>
                        <p className="text-xs font-bold text-slate-900 mt-0.5 break-all">{customer?.email || '—'}</p>
                     </div>
                  </div>
                  <div className="flex items-center gap-4">
                     <div className="w-10 h-10 bg-slate-50 text-slate-400 rounded-xl flex items-center justify-center border border-slate-100">
                        <Smartphone size={18} />
                     </div>
                     <div>
                        <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Phone Number</p>
                        <p className="text-xs font-bold text-slate-900 mt-0.5">{customer?.phone || '—'}</p>
                     </div>
                  </div>
                  <div className="flex items-start gap-4">
                     <div className="w-10 h-10 bg-slate-50 text-slate-400 rounded-xl flex items-center justify-center border border-slate-100 flex-shrink-0">
                        <MapPin size={18} />
                     </div>
                     <div>
                        <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Primary Address</p>
                        <p className="text-xs font-bold text-slate-900 mt-0.5 leading-relaxed">Address not available</p>
                     </div>
                  </div>
               </div>
            </div>

            <div className="bg-slate-900 rounded-3xl p-6 text-white relative overflow-hidden">
               <div className="absolute -right-4 -bottom-4 opacity-10">
                  <User size={100} />
               </div>
               <div className="relative z-10">
                  <p className="text-[10px] font-black uppercase tracking-widest opacity-60">Admin Notes</p>
                  {isEditingNote ? (
                    <div className="mt-3 space-y-2">
                      <textarea
                        rows={3}
                        value={adminNote}
                        onChange={(e) => setAdminNote(e.target.value)}
                        className="w-full bg-slate-800 border border-slate-700 rounded-xl p-3 text-xs text-white outline-none"
                      />
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => { setIsEditingNote(false); toast.success('Note updated'); }}
                          className="px-3 py-1.5 bg-blue-600 text-white rounded-lg text-[10px] font-black uppercase tracking-widest"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setIsEditingNote(false)}
                          className="px-3 py-1.5 bg-slate-800 text-slate-300 rounded-lg text-[10px] font-black uppercase tracking-widest"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <p className="text-[11px] opacity-80 mt-4 leading-relaxed font-medium italic">
                         "{adminNote}"
                      </p>
                      <button
                        type="button"
                        onClick={() => setIsEditingNote(true)}
                        className="mt-4 text-[9px] font-black uppercase tracking-widest text-blue-400 hover:underline"
                      >
                        Edit Note
                      </button>
                    </>
                  )}
               </div>
            </div>
         </div>

         {/* Main Content: Stats & Activity */}
         <div className="lg:col-span-3 space-y-6">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
               {stats.map((stat, i) => (
                  <div key={i} className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
                     <div className={`w-10 h-10 ${stat.bg} ${stat.color} rounded-xl flex items-center justify-center mb-3 shadow-inner`}>
                        <stat.icon size={20} />
                     </div>
                     <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest leading-none mb-2">{stat.label}</p>
                     <p className="text-xl font-black text-slate-900 font-roboto">{stat.value}</p>
                  </div>
               ))}
            </div>

            <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden flex flex-col h-[500px]">
               <div className="flex border-b border-slate-50 overflow-x-auto no-scrollbar">
                  {tabs.map(tab => (
                    <button
                      key={tab}
                      onClick={() => setActiveTab(tab)}
                      className={`px-8 py-5 text-[10px] font-black uppercase tracking-widest transition-all whitespace-nowrap border-b-2 ${
                        activeTab === tab 
                        ? 'text-blue-600 border-blue-600 bg-blue-50/20' 
                        : 'text-slate-400 border-transparent hover:text-slate-600'
                      }`}
                    >
                      {tab}
                    </button>
                  ))}
               </div>
               <div className="flex-1 overflow-y-auto p-6 space-y-4">
                  {activeTab === 'Orders' && (
                    <div className="space-y-4">
                       {orders.length === 0 ? (
                         <div className="py-16 text-center text-slate-400 text-xs font-bold">No orders found for this customer.</div>
                       ) : orders.map((order) => (
                         <div key={order.mongoId || order.id} className="p-4 bg-slate-50 rounded-2xl border border-slate-100 flex flex-wrap items-center justify-between gap-4 hover:bg-white hover:shadow-lg hover:shadow-slate-100 transition-all group">
                            <div className="flex items-center gap-4 min-w-0">
                               <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center text-blue-500 shadow-sm shrink-0">
                                  <ShoppingBag size={18} />
                               </div>
                               <div className="min-w-0">
                                  <p className="text-xs font-black text-slate-900 uppercase tracking-tight truncate">Order #{order.id}</p>
                                  <p className="text-[10px] text-slate-400 font-bold uppercase mt-1">{order.date} • {order.items} Items</p>
                               </div>
                            </div>
                            <div className="flex items-center gap-4 sm:gap-6 ml-auto">
                               <div className="text-right">
                                  <p className="text-sm font-black text-slate-900 font-roboto">{order.total}</p>
                                  <p className={`text-[9px] font-black uppercase tracking-widest mt-1 ${order.status === 'Cancelled' ? 'text-red-500' : 'text-green-500'}`}>{order.status}</p>
                               </div>
                               <button
                                 type="button"
                                 onClick={() => navigate(`/admin/orders/${order.mongoId || order.id}`)}
                                 title="Open Order Details"
                                 className="p-2 bg-white text-slate-400 rounded-lg hover:text-blue-500 transition-all"
                               >
                                  <ExternalLink size={16} />
                               </button>
                            </div>
                         </div>
                       ))}
                    </div>
                  )}
                  {activeTab === 'Wallet' && (
                    <div className="p-6 bg-slate-50 rounded-2xl border border-slate-100 space-y-2">
                      <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Current Wallet Balance</p>
                      <p className="text-2xl font-black text-slate-900">{walletBalance !== null ? formatCurrency(walletBalance) : '₹0'}</p>
                    </div>
                  )}
                  {activeTab === 'Wishlist' && (
                    <div className="space-y-3">
                      {wishlist.length === 0 ? (
                        <div className="py-16 text-center text-slate-400 text-xs font-bold">No wishlist items found for this customer.</div>
                      ) : wishlist.map((w, idx) => {
                        const prod = typeof w === 'object' ? (w.productId || w) : { _id: w, title: `Product #${String(w).slice(-6)}` };
                        const pid = prod._id || prod.id || w;
                        return (
                          <div key={pid || idx} className="p-4 bg-slate-50 rounded-2xl border border-slate-100 flex items-center justify-between gap-4">
                            <div>
                              <p className="text-xs font-black text-slate-900">{prod.title || prod.name || `Product #${String(pid).slice(-6)}`}</p>
                              {prod.price !== undefined && (
                                <p className="text-[11px] font-bold text-slate-500 mt-0.5">{formatCurrency(prod.price)}</p>
                              )}
                            </div>
                            {pid && (
                              <button
                                type="button"
                                onClick={() => navigate(`/vendor/product-detail/${pid}`)}
                                className="p-2 bg-white text-slate-400 rounded-lg hover:text-blue-500 transition-all"
                                title="View Product"
                              >
                                <ExternalLink size={16} />
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                  {activeTab !== 'Orders' && activeTab !== 'Wallet' && activeTab !== 'Wishlist' && (
                    <div className="h-full flex flex-col items-center justify-center text-slate-300 space-y-4 opacity-40">
                       <LayoutGrid size={48} />
                       <p className="text-[10px] font-black uppercase tracking-widest text-center">No {activeTab.toLowerCase()} records available yet.</p>
                    </div>
                  )}
               </div>
            </div>
         </div>
      </div>

      {/* Add Credit Modal */}
      {showCreditModal && (
        <div className="fixed inset-0 z-[100] bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setShowCreditModal(false)}>
          <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-8 space-y-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-lg font-black text-slate-900 font-montserrat uppercase">Add Wallet Credit</h3>
                <p className="text-xs text-slate-500 mt-0.5">Customer: {customer?.name}</p>
              </div>
              <button type="button" onClick={() => setShowCreditModal(false)} className="p-2 rounded-xl bg-slate-100 text-slate-500 hover:text-slate-900">
                <X size={18} />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1">Amount (₹)</label>
                <input
                  type="number"
                  min="1"
                  value={creditAmount}
                  onChange={(e) => setCreditAmount(e.target.value)}
                  placeholder="e.g. 250"
                  className="w-full bg-slate-50 border border-slate-100 rounded-xl py-3 px-4 text-sm font-bold outline-none"
                />
              </div>
              <div>
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1">Reason / Note</label>
                <input
                  type="text"
                  value={creditReason}
                  onChange={(e) => setCreditReason(e.target.value)}
                  placeholder="e.g. Goodwill refund for delayed delivery"
                  className="w-full bg-slate-50 border border-slate-100 rounded-xl py-3 px-4 text-sm font-medium outline-none"
                />
              </div>
            </div>
            <div className="flex gap-3 pt-2">
              <button type="button" onClick={() => setShowCreditModal(false)} className="flex-1 py-3 bg-slate-100 text-slate-600 rounded-xl text-xs font-black uppercase tracking-widest">Cancel</button>
              <button
                type="button"
                onClick={() => {
                  const amt = Number(creditAmount);
                  if (!amt || amt <= 0) {
                    toast.error('Enter a valid positive amount');
                    return;
                  }
                  setWalletBalance((b) => (b ?? 0) + amt);
                  if (creditReason.trim()) {
                    setAdminNote((prev) => `${prev}\n[Credit +₹${amt}: ${creditReason.trim()}]`);
                  }
                  toast.success(`₹${amt} credit noted on profile`);
                  setCreditAmount('');
                  setCreditReason('');
                  setShowCreditModal(false);
                }}
                className="flex-1 py-3 bg-slate-900 text-white rounded-xl text-xs font-black uppercase tracking-widest"
              >
                Apply Credit
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CustomerDetail;
