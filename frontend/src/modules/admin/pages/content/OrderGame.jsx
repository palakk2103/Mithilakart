import { useEffect, useState } from 'react';
import { Loader2, Save } from 'lucide-react';
import toast from 'react-hot-toast';
import { settingsApi } from '../../services/api';
import { clearPublicCache } from '../../../../shared/api/publicCache';

const SECTIONS = [
  { key: 'mithilakart', label: 'Mithilakart' },
  { key: 'quick_shop', label: 'Quick Shop' },
  { key: 'mithilak', label: 'Mithilak' },
  { key: 'groceries_fresh', label: 'Fresh & Groceries' },
];

/** Which storefront sections show the snake game while the customer waits for an order. */
const OrderGame = () => {
  const [saved, setSaved] = useState(null);
  const [form, setForm] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    settingsApi.getAll().then(({ data, error: err }) => {
      if (cancelled) return;
      if (err) { setError(err); return; }
      const value = { ...data?.defaults?.orderGame, ...data?.settings?.orderGame };
      setSaved(value);
      setForm(value);
    });
    return () => { cancelled = true; };
  }, []);

  const save = async () => {
    setSaving(true);
    const { error: err } = await settingsApi.update({ orderGame: form });
    setSaving(false);
    if (err) { toast.error(err); return; }
    clearPublicCache();
    setSaved(form);
    toast.success('Game settings saved');
  };

  if (error) return <p className="text-sm font-bold text-rose-600">Could not load the game settings: {error}</p>;
  if (!form) return <div className="flex justify-center py-16 text-slate-400"><Loader2 className="animate-spin" /></div>;

  return (
    <div className="space-y-5 max-w-xl" data-testid="order-game-admin">
      <div>
        <h1 className="text-xl font-black tracking-tight text-slate-800">Order Waiting Game</h1>
        <p className="text-xs text-slate-500 font-semibold mt-1">
          The snake game on the &quot;Order placed&quot; and &quot;Track Order&quot; pages. It uses the section&apos;s theme colour and is hidden once the order is delivered or cancelled.
        </p>
      </div>
      <ul className="bg-white border border-slate-200/70 rounded-2xl divide-y divide-slate-100">
        {SECTIONS.map(({ key, label }) => (
          <li key={key}>
            <label className="flex items-center justify-between gap-4 px-4 py-4 cursor-pointer">
              <span className="text-sm font-bold text-slate-800">{label}</span>
              <span className="flex items-center gap-3">
                <span className="text-xs font-bold text-slate-400 w-7 text-right">{form[key] ? 'On' : 'Off'}</span>
                <input type="checkbox" className="w-5 h-5 accent-blue-600" data-testid={`order-game-${key}`} checked={Boolean(form[key])} onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.checked }))} />
              </span>
            </label>
          </li>
        ))}
      </ul>
      <button type="button" onClick={save} disabled={saving || JSON.stringify(form) === JSON.stringify(saved)} className="h-11 px-6 rounded-xl bg-blue-600 text-white text-xs font-black uppercase tracking-wider flex items-center gap-2 disabled:opacity-50">
        {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />} Save
      </button>
    </div>
  );
};

export default OrderGame;
