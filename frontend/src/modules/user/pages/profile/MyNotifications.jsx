import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Bell, ChevronRight } from 'lucide-react';
import { isAuthenticated } from '../../../../shared/api/tokenStorage';
import useTabTheme from '../../../../shared/hooks/useTabTheme';
import LoginRequiredCard from '../../../../shared/components/LoginRequiredCard';
import { getNotifications, markAllNotificationsRead } from '../../services/userApi';
import PageBanners from '../../components/vendor/landing/PageBanners';

/** Where a notification leads, if anywhere. */
const linkFor = (note) => {
  if (!note.referenceId) return null;
  if (note.referenceType === 'product' || note.referenceType === 'promotion') return `/product-detail/${note.referenceId}`;
  if (note.referenceType === 'order') return `/profile/orders/${note.referenceId}`;
  return null;
};

const when = (value) => new Date(value).toLocaleString('en-IN', {
  day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit',
});

const MyNotifications = () => {
  const navigate = useNavigate();
  const { activeFlow } = useTabTheme();
  const loggedIn = isAuthenticated('customer');
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!loggedIn) return undefined;
    let cancelled = false;
    getNotifications({ limit: 50 })
      .then((data) => {
        if (cancelled) return;
        setItems(data?.items || []);
        // Opening the list is reading it; the dots stay for this visit.
        if (data?.unreadCount) markAllNotificationsRead().catch(() => {});
      })
      .catch((err) => { if (!cancelled) setError(err?.message || 'Could not load notifications'); });
    return () => { cancelled = true; };
  }, [loggedIn]);

  return (
    <div className="min-h-screen bg-slate-50 pb-24" data-flow={activeFlow}>
      <div className="sticky top-0 z-40 p-4 flex items-center gap-4 bg-white border-b border-slate-100">
        <button type="button" onClick={() => navigate(-1)} className="p-1 rounded-full hover:bg-slate-50 text-slate-800" aria-label="Go back">
          <ArrowLeft size={22} />
        </button>
        <h1 className="text-[17px] font-black uppercase tracking-widest text-slate-900">My Notifications</h1>
      </div>

      <PageBanners page="notifications" className="px-3 pt-3 max-w-xl mx-auto" />
      {!loggedIn ? (
        <LoginRequiredCard title="Login to see notifications" subtitle="Order updates and back-in-stock alerts appear here." icon={Bell} />
      ) : (
        <div className="max-w-xl mx-auto px-3 py-3 space-y-2">
          {error && <p className="text-[13px] text-red-600 text-center py-6">{error}</p>}
          {!error && items === null && <p className="text-[13px] text-slate-500 text-center py-6">Loading…</p>}
          {items?.length === 0 && <p className="text-[13px] text-slate-500 text-center py-10">No notifications yet.</p>}
          {items?.map((note) => {
            const to = linkFor(note);
            return (
              <button
                type="button"
                key={note._id || note.id}
                onClick={() => to && navigate(to)}
                data-testid="notification"
                className={`w-full text-left flex items-start gap-3 bg-white border border-slate-100 rounded-2xl p-3.5 shadow-sm ${to ? 'cursor-pointer active:scale-[0.99]' : 'cursor-default'}`}
              >
                <span className="w-9 h-9 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center flex-shrink-0"><Bell size={17} /></span>
                <span className="flex-1 min-w-0">
                  <span className="flex items-center gap-2">
                    <span className="text-[13.5px] font-black text-slate-900">{note.title}</span>
                    {!note.isRead && <span className="w-2 h-2 rounded-full bg-red-500 flex-shrink-0" aria-label="Unread" />}
                  </span>
                  <span className="block text-[12.5px] text-slate-600 mt-0.5">{note.body}</span>
                  <span className="block text-[11px] text-slate-400 mt-1">{when(note.createdAt)}</span>
                </span>
                {to && <ChevronRight size={16} className="text-slate-400 mt-2.5 flex-shrink-0" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default MyNotifications;
