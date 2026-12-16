import { useEffect, useState } from 'react';
import { Flower2, UserRound, IndianRupee, LayoutTemplate, ExternalLink, Eraser, CalendarCheck, DownloadCloud, Loader2, Sparkles } from 'lucide-react';
import toast from 'react-hot-toast';
import usePurohitStore from '../../../features/purohit/usePurohitStore';
import { buildImportPayload, readLegacyCatalog, isLegacyImportDone, markLegacyImportDone, starterCatalog } from '../../../features/purohit/legacyImport';
import RitualsPanel from './purohit/RitualsPanel';
import PanditsPanel from './purohit/PanditsPanel';
import ServicesPanel from './purohit/ServicesPanel';
import HomepagePanel from './purohit/HomepagePanel';
import BookingsPanel from './purohit/BookingsPanel';
import usePujaBookingStore from '../../../features/purohit/usePujaBookingStore';

const TABS = [
  { id: 'home', label: 'Homepage Section', icon: LayoutTemplate },
  { id: 'rituals', label: 'Rituals', icon: Flower2 },
  { id: 'pandits', label: 'Pandits', icon: UserRound },
  { id: 'services', label: 'Pandit Cards', icon: IndianRupee },
  { id: 'bookings', label: 'Bookings', icon: CalendarCheck },
];

const btn = 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border font-bold text-xs hover:bg-slate-50 cursor-pointer disabled:opacity-50';

/**
 * Admin: Purohit & Ritual Services (Mithilak tab).
 * The catalogue is saved on the server, so every device and customer sees what is set here.
 */
const PurohitServicesManager = () => {
  const [tab, setTab] = useState('home');
  const status = usePurohitStore((st) => st.status);
  const source = usePurohitStore((st) => st.source);
  const error = usePurohitStore((st) => st.error);
  const rituals = usePurohitStore((st) => st.rituals);
  const pandits = usePurohitStore((st) => st.pandits);
  const services = usePurohitStore((st) => st.services);
  const removeSampleData = usePurohitStore((st) => st.removeSampleData);
  const importLegacy = usePurohitStore((st) => st.importLegacy);
  const [legacy, setLegacy] = useState(() => (isLegacyImportDone() ? null : readLegacyCatalog()));
  const [busy, setBusy] = useState('');
  const hasSamples = pandits.some((p) => p.isSample);
  const ready = status === 'ready' && source === 'admin';
  const empty = ready && !rituals.length && !pandits.length;

  useEffect(() => {
    usePurohitStore.getState().loadAdmin();
    // Leaving the admin page: forget the full copy so shoppers' screens load the live one.
    return () => usePurohitStore.getState().reset();
  }, []);

  const bookingCount = usePujaBookingStore((st) => st.adminBookings.length);
  useEffect(() => { usePujaBookingStore.getState().loadAdminBookings(); }, []);
  const counts = { rituals: rituals.length, pandits: pandits.length, services: services.length, bookings: bookingCount };

  const runImport = async (catalog, label, { markDone = false } = {}) => {
    setBusy(label);
    try {
      const payload = await buildImportPayload(catalog);
      const res = await importLegacy(payload);
      if (!res) return;
      const n = res.imported || {};
      toast.success(`Added ${n.rituals || 0} rituals, ${n.pandits || 0} pandits, ${n.services || 0} cards`);
      if (markDone) { markLegacyImportDone(); setLegacy(null); }
    } catch (e) {
      toast.error(e?.message || 'Import failed');
    } finally { setBusy(''); }
  };

  return (
    <div className="max-w-6xl mx-auto p-4 sm:p-6 space-y-5 min-w-0 [contain:inline-size]" data-testid="purohit-manager">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Purohit &amp; Ritual Services Management</h1>
          <p className="text-sm text-slate-500 mt-1">Rituals, pandit profiles, pricing and the Mithilak homepage section. Saved on the server — every device sees the same data.</p>
        </div>
        <a href="/mithilak" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50">
          <ExternalLink size={14} /> Open Mithilak tab
        </a>
      </div>

      {status === 'error' && !ready && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 flex items-center justify-between gap-3" data-testid="purohit-load-error">
          <span><b>Could not load the catalogue.</b> {error}</span>
          <button type="button" className={`${btn} border-rose-300`} onClick={() => usePurohitStore.getState().loadAdmin()}>Try again</button>
        </div>
      )}

      {ready && legacy && (
        <div className="flex items-start gap-3 rounded-2xl border border-blue-200 bg-blue-50 px-4 py-3" data-testid="purohit-import-banner">
          <DownloadCloud size={18} className="text-blue-600 flex-shrink-0 mt-0.5" />
          <div className="text-xs text-blue-900 leading-relaxed">
            <p className="font-bold">This browser still has Purohit data from before ({legacy.rituals.length} rituals, {legacy.pandits.length} pandits, {legacy.services.length} cards)</p>
            <p>That data was only saved here. Move it to the server once so every device sees it. Nothing is duplicated if you do this twice.</p>
            <div className="flex flex-wrap gap-2 mt-2">
              <button type="button" disabled={Boolean(busy)} onClick={() => runImport(legacy, 'legacy', { markDone: true })} className={`${btn} border-blue-300`} data-testid="purohit-import-btn">
                {busy === 'legacy' ? <Loader2 size={12} className="animate-spin" /> : <DownloadCloud size={12} />} Move to server
              </button>
              <button type="button" disabled={Boolean(busy)} onClick={() => { markLegacyImportDone(); setLegacy(null); }} className={`${btn} border-blue-300`}>Not needed</button>
            </div>
          </div>
        </div>
      )}

      {empty && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3" data-testid="purohit-empty-banner">
          <Sparkles size={18} className="text-amber-600 flex-shrink-0 mt-0.5" />
          <div className="text-xs text-amber-900 leading-relaxed">
            <p className="font-bold">No purohit data on the server yet</p>
            <p>Customers see nothing until you add rituals and pandits. You can start from the usual rituals (and sample pandits to try the flow, which you can remove later).</p>
            <div className="flex flex-wrap gap-2 mt-2">
              <button type="button" disabled={Boolean(busy)} onClick={() => runImport(starterCatalog({ withPandits: false }), 'starter')} className={`${btn} border-amber-300`} data-testid="purohit-starter-rituals">
                {busy === 'starter' && <Loader2 size={12} className="animate-spin" />} Add starter rituals
              </button>
              <button type="button" disabled={Boolean(busy)} onClick={() => runImport(starterCatalog({ withPandits: true }), 'starter-all')} className={`${btn} border-amber-300`}>
                {busy === 'starter-all' && <Loader2 size={12} className="animate-spin" />} Add rituals + sample pandits
              </button>
            </div>
          </div>
        </div>
      )}

      {ready && hasSamples && !empty && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-600">
          <span>Sample pandit profiles are live for customers.</span>
          <button
            type="button"
            onClick={async () => { if (window.confirm('Remove all sample pandit profiles and their listings? Rituals are kept.') && await removeSampleData()) toast.success('Sample pandits removed'); }}
            className={`${btn} border-slate-300`}
          >
            <Eraser size={12} /> Remove sample pandits
          </button>
        </div>
      )}

      {!ready && status !== 'error' && (
        <div className="flex items-center justify-center py-20 text-slate-400" data-testid="purohit-loading"><Loader2 className="animate-spin" size={28} /></div>
      )}

      {ready && (
        <>
          <div className="flex gap-1 overflow-x-auto no-scrollbar border-b border-slate-200" role="tablist">
            {TABS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tab === id}
                onClick={() => setTab(id)}
                data-testid={`purohit-tab-${id}`}
                className={`flex items-center gap-1.5 px-4 py-2.5 -mb-px border-b-2 text-sm font-bold whitespace-nowrap cursor-pointer transition-colors ${tab === id ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
              >
                <Icon size={15} /> {label}
                {counts[id] !== undefined && <span className="ml-0.5 text-[10px] px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-500">{counts[id]}</span>}
              </button>
            ))}
          </div>

          <div role="tabpanel">
            {tab === 'home' && <HomepagePanel />}
            {tab === 'rituals' && <RitualsPanel />}
            {tab === 'pandits' && <PanditsPanel />}
            {tab === 'services' && <ServicesPanel />}
            {tab === 'bookings' && <BookingsPanel />}
          </div>
        </>
      )}
    </div>
  );
};

export default PurohitServicesManager;
