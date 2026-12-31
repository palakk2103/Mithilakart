import SearchInput from '../../../../shared/components/SearchInput';
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import toast from 'react-hot-toast';
import { supportApi } from '../../services/api';
import { extractList, mapTicket } from '../../utils/mappers';
import { fetchAllPages } from '../../utils/listSearch';
import { CheckCircle2, Clock, MessageSquare, Send, Inbox, Loader2, ArrowLeft } from 'lucide-react';

const TABS = [
  { key: 'all', label: 'All' },
  { key: 'open', label: 'Open' },
  { key: 'in_progress', label: 'In Progress' },
  { key: 'closed', label: 'Closed' }, // closed + resolved
];
const isClosed = (t) => t.rawStatus === 'closed' || t.rawStatus === 'resolved';

const STATUS_STYLE = {
  open: 'bg-red-50 text-red-600 border-red-100',
  in_progress: 'bg-blue-50 text-blue-600 border-blue-100',
  resolved: 'bg-green-50 text-green-600 border-green-100',
  closed: 'bg-green-50 text-green-600 border-green-100',
};
const StatusBadge = ({ ticket }) => (
  <span className={`px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-widest border ${STATUS_STYLE[ticket.rawStatus] || STATUS_STYLE.open}`}>
    {ticket.status}
  </span>
);

const timeOf = (d) => (d ? new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '');

/** Support helpdesk: real tickets, the customer's message + replies, reply and resolve. */
const Tickets = () => {
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState('all');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const { data, error: apiError } = await fetchAllPages(supportApi.getAll);
    if (apiError) { setError(apiError); setTickets([]); } else { setError(null); setTickets(extractList(data).map(mapTicket)); }
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const openTicket = useCallback(async (id) => {
    setSelectedId(id);
    setDetail(null);
    const { data, error: apiError } = await supportApi.getById(id);
    if (apiError) { toast.error(apiError); return; }
    setDetail(mapTicket(data?.ticket || data));
  }, []);

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tickets.filter((t) => {
      if (activeTab === 'closed' ? !isClosed(t) : activeTab !== 'all' && t.rawStatus !== activeTab) return false;
      return !q || [t.id, t.subject, t.user, t.category].some((v) => String(v || '').toLowerCase().includes(q));
    });
  }, [tickets, activeTab, search]);

  const stats = useMemo(() => {
    const today = new Date().toDateString();
    return [
      { label: 'Open', value: tickets.filter((t) => t.rawStatus === 'open').length, icon: Inbox, color: 'text-red-500', bg: 'bg-red-50' },
      { label: 'In Progress', value: tickets.filter((t) => t.rawStatus === 'in_progress').length, icon: Clock, color: 'text-blue-500', bg: 'bg-blue-50' },
      { label: 'Closed Today', value: tickets.filter((t) => isClosed(t) && t.closedAt && new Date(t.closedAt).toDateString() === today).length, icon: CheckCircle2, color: 'text-green-500', bg: 'bg-green-50' },
      { label: 'Total Tickets', value: tickets.length, icon: MessageSquare, color: 'text-indigo-500', bg: 'bg-indigo-50' },
    ];
  }, [tickets]);

  const sendReply = async () => {
    const message = reply.trim();
    if (!message || !detail) return;
    setBusy(true);
    const { error: apiError } = await supportApi.reply(detail.dbId, message);
    setBusy(false);
    if (apiError) { toast.error(apiError); return; }
    setReply('');
    toast.success('Reply sent');
    await Promise.all([openTicket(detail.dbId), load()]);
  };

  const resolve = async () => {
    if (!detail || !window.confirm(`Close ticket "${detail.subject}"?`)) return;
    setBusy(true);
    const { error: apiError } = await supportApi.close(detail.dbId);
    setBusy(false);
    if (apiError) { toast.error(apiError); return; }
    toast.success('Ticket closed');
    await Promise.all([openTicket(detail.dbId), load()]);
  };

  const thread = detail ? [
    { authorType: 'customer', message: detail.message, createdAt: detail.createdAt },
    ...detail.replies,
  ] : [];

  return (
    <div className="space-y-6 pb-20 animate-in fade-in duration-700">
      <div className="flex flex-col gap-4 sm:flex-row sm:justify-between sm:items-end">
        <div>
          <h1 className="text-2xl sm:text-3xl lg:text-4xl break-words font-semibold text-slate-900 tracking-tight font-montserrat uppercase">Support Helpdesk</h1>
          <p className="text-slate-500 font-medium mt-1 font-raleway">Manage customer inquiries, disputes and platform support tickets.</p>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {stats.map((stat) => (
          <div key={stat.label} className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-4 min-w-0">
            <div className={`w-11 h-11 ${stat.bg} ${stat.color} rounded-xl flex items-center justify-center shadow-inner flex-shrink-0`}>
              <stat.icon size={22} />
            </div>
            <div className="min-w-0">
              <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest leading-tight mb-1.5">{stat.label}</p>
              <p className="text-xl font-black text-slate-900 font-roboto leading-none">{stat.value}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Ticket list (hidden on small screens while a ticket is open) */}
        <div className={`lg:col-span-1 bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden flex flex-col h-[600px] ${selectedId ? 'hidden lg:flex' : ''}`}>
          <div className="p-4 border-b border-slate-50 space-y-3">
            <div className="grid grid-cols-4 gap-1.5" role="tablist">
              {TABS.map((tab) => (
                <button key={tab.key} type="button" role="tab" aria-selected={activeTab === tab.key} onClick={() => setActiveTab(tab.key)}
                  className={`py-2 px-1 rounded-lg text-[10px] font-black uppercase tracking-wide leading-tight transition-all ${activeTab === tab.key ? 'bg-slate-900 text-white' : 'bg-slate-50 text-slate-500 hover:bg-slate-100'}`}>
                  {tab.label}
                </button>
              ))}
            </div>
            <SearchInput type="text" placeholder="Search support tickets..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <div className="flex-1 overflow-y-auto no-scrollbar divide-y divide-slate-50">
            {loading && <div className="flex justify-center py-10 text-slate-400"><Loader2 className="animate-spin" /></div>}
            {!loading && error && <p className="p-6 text-sm font-semibold text-red-600">{error}</p>}
            {!loading && !error && !shown.length && <p className="p-6 text-center text-sm font-semibold text-slate-400">No tickets here.</p>}
            {shown.map((ticket) => (
              <button key={ticket.dbId} type="button" onClick={() => openTicket(ticket.dbId)}
                className={`w-full text-left p-5 transition-all border-l-4 ${selectedId === ticket.dbId ? 'bg-blue-50/50 border-blue-500' : 'border-transparent hover:bg-blue-50/30 hover:border-blue-300'}`}>
                <div className="flex justify-between items-start gap-2 mb-2">
                  <span className="text-[10px] font-black text-blue-600 font-roboto truncate">{ticket.id}</span>
                  <span className="text-[10px] text-slate-400 font-bold uppercase flex-shrink-0">{ticket.date}</span>
                </div>
                <h4 className="text-sm font-black text-slate-900 font-montserrat truncate">{ticket.subject}</h4>
                <p className="text-[11px] text-slate-400 font-bold mt-1 truncate">{ticket.user} • {ticket.priority} priority</p>
                <div className="mt-3"><StatusBadge ticket={ticket} /></div>
              </button>
            ))}
          </div>
        </div>

        {/* Conversation */}
        <div className={`lg:col-span-2 bg-white rounded-3xl border border-slate-100 shadow-sm flex-col h-[600px] relative overflow-hidden ${selectedId ? 'flex' : 'hidden lg:flex'}`}>
          {!selectedId ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-8 text-slate-400">
              <MessageSquare size={40} className="opacity-30 mb-3" />
              <p className="text-sm font-bold">Select a ticket to read and reply.</p>
            </div>
          ) : !detail ? (
            <div className="flex-1 flex items-center justify-center text-slate-400"><Loader2 className="animate-spin" /></div>
          ) : (
            <>
              <div className="p-4 sm:p-6 border-b border-slate-50 flex justify-between items-center gap-3 bg-white z-10">
                <div className="flex items-center gap-3 min-w-0">
                  <button type="button" aria-label="Back to tickets" onClick={() => setSelectedId(null)} className="lg:hidden p-2 -ml-2 rounded-xl text-slate-500 hover:bg-slate-100"><ArrowLeft size={18} /></button>
                  <div className="w-11 h-11 bg-slate-100 rounded-2xl flex items-center justify-center text-slate-500 font-black text-lg flex-shrink-0">
                    {(detail.user || 'C').charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-base sm:text-lg font-black text-slate-900 font-montserrat tracking-tight truncate">{detail.subject}</h3>
                    <p className="text-[11px] text-slate-400 font-bold truncate">{detail.user} • {detail.id} • <StatusBadge ticket={detail} /></p>
                  </div>
                </div>
                {!isClosed(detail) && (
                  <button type="button" onClick={resolve} disabled={busy} className="flex items-center gap-1.5 px-3 py-2.5 bg-green-50 text-green-700 rounded-xl text-xs font-bold hover:bg-green-100 transition-all disabled:opacity-50 flex-shrink-0">
                    <CheckCircle2 size={16} /> <span className="hidden sm:inline">Mark resolved</span>
                  </button>
                )}
              </div>

              <div className="flex-1 overflow-y-auto no-scrollbar p-4 sm:p-8 space-y-5 bg-slate-50/30">
                {thread.map((m, i) => {
                  const mine = m.authorType === 'admin';
                  return (
                    <div key={`${m.createdAt}-${i}`} className={`flex max-w-[85%] ${mine ? 'ml-auto justify-end' : ''}`}>
                      <div className={`p-4 rounded-2xl shadow-sm ${mine ? 'bg-blue-500 text-white rounded-tr-none' : 'bg-white border border-slate-100 text-slate-700 rounded-tl-none'}`}>
                        <p className="text-sm font-medium leading-relaxed whitespace-pre-wrap break-words">{m.message}</p>
                        <p className={`text-[10px] font-bold mt-2 text-right ${mine ? 'text-white/60' : 'text-slate-300'}`}>{mine ? 'Support' : detail.user} · {timeOf(m.createdAt)}</p>
                      </div>
                    </div>
                  );
                })}
              </div>

              {isClosed(detail) ? (
                <p className="p-5 border-t border-slate-50 text-center text-xs font-bold text-slate-400">This ticket is closed.</p>
              ) : (
                <div className="p-4 sm:p-6 border-t border-slate-50 bg-white">
                  <div className="flex gap-3 items-end">
                    <textarea
                      value={reply}
                      onChange={(e) => setReply(e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) sendReply(); }}
                      placeholder="Type your response… (Ctrl+Enter to send)"
                      aria-label="Reply"
                      rows={2}
                      className="flex-1 min-w-0 bg-slate-50 border border-slate-100 rounded-2xl py-3 px-4 text-sm font-medium focus:ring-4 focus:ring-blue-50 transition-all outline-none text-slate-900 resize-none"
                    />
                    <button type="button" aria-label="Send reply" onClick={sendReply} disabled={busy || !reply.trim()} className="p-4 bg-blue-600 text-white rounded-2xl shadow-xl shadow-blue-200 hover:scale-105 active:scale-95 transition-all disabled:opacity-50 disabled:hover:scale-100">
                      {busy ? <Loader2 size={20} className="animate-spin" /> : <Send size={20} />}
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default Tickets;
