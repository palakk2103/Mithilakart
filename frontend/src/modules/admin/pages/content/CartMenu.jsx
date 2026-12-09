import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Loader2, RotateCcw, Save } from 'lucide-react';
import toast from 'react-hot-toast';
import { settingsApi } from '../../services/api';
import { CART_MENU_ICONS, CART_MENU_ICON_KEYS, cartMenuIcon } from '../../../../shared/utils/cartMenuIcons';

const TABS = [
  { key: 'mithilakart', label: 'Mithilakart' },
  { key: 'quick_shop', label: 'Quick Shop' },
  { key: 'mithilak', label: 'Mithilak' },
  { key: 'groceries_fresh', label: 'Fresh & Groceries' },
];

const clone = (v) => JSON.parse(JSON.stringify(v));
const card = 'rounded-3xl border border-slate-200/70 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,.04),0_8px_24px_-12px_rgba(15,23,42,.12)]';
const field = 'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-800 outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-200';

/** A saved menu laid over the server's default menu: every group and row present, admin order kept. */
function mergeMenu(defaults, saved) {
  const src = saved && typeof saved === 'object' ? saved : {};
  const byKey = (list) => new Map((Array.isArray(list) ? list : []).filter((x) => x && x.key).map((x) => [x.key, x]));
  const savedGroups = byKey(src.groups);
  const order = [...(Array.isArray(src.groups) ? src.groups.map((g) => g?.key) : []), ...defaults.groups.map((g) => g.key)];
  const groups = [];
  [...new Set(order)].forEach((gk) => {
    const def = defaults.groups.find((g) => g.key === gk);
    if (!def) return;
    const sg = savedGroups.get(gk) || {};
    const savedItems = byKey(sg.items);
    const itemOrder = [...(Array.isArray(sg.items) ? sg.items.map((i) => i?.key) : []), ...def.items.map((i) => i.key)];
    const items = [...new Set(itemOrder)].filter((k) => def.items.some((d) => d.key === k)).map((k) => {
      const d = def.items.find((x) => x.key === k);
      const s = savedItems.get(k) || {};
      return {
        key: k,
        enabled: s.enabled !== false,
        label: typeof s.label === 'string' && s.label.trim() ? s.label : d.label,
        sub: typeof s.sub === 'string' ? s.sub : d.sub,
        icon: CART_MENU_ICONS[s.icon] ? s.icon : d.icon,
      };
    });
    groups.push({ key: gk, title: typeof sg.title === 'string' && sg.title.trim() ? sg.title : def.title, items });
  });
  return { enabled: src.enabled !== false, title: typeof src.title === 'string' && src.title.trim() ? src.title : defaults.title, groups };
}

const Switch = ({ on, onChange, label }) => (
  <button
    type="button"
    role="switch"
    aria-checked={on}
    aria-label={label}
    onClick={() => onChange(!on)}
    className={`relative h-6 w-11 flex-shrink-0 rounded-full transition-colors ${on ? 'bg-emerald-500' : 'bg-slate-300'}`}
  >
    <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${on ? 'left-[22px]' : 'left-0.5'}`} />
  </button>
);

const Arrows = ({ onUp, onDown, canUp, canDown, label }) => (
  <span className="flex flex-col">
    <button type="button" aria-label={`Move ${label} up`} disabled={!canUp} onClick={onUp} className="rounded p-0.5 text-slate-500 hover:bg-slate-100 disabled:opacity-25"><ArrowUp size={15} /></button>
    <button type="button" aria-label={`Move ${label} down`} disabled={!canDown} onClick={onDown} className="rounded p-0.5 text-slate-500 hover:bg-slate-100 disabled:opacity-25"><ArrowDown size={15} /></button>
  </span>
);

const IconPicker = ({ value, onPick, label }) => {
  const [open, setOpen] = useState(false);
  const Current = cartMenuIcon(value);
  return (
    <span className="relative">
      <button type="button" aria-label={`Change icon of ${label}`} aria-expanded={open} data-testid="icon-btn" onClick={() => setOpen((o) => !o)} className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-400">
        <Current size={20} />
      </button>
      {open && (
        <>
          <button type="button" aria-label="Close icon list" className="fixed inset-0 z-10 cursor-default" onClick={() => setOpen(false)} />
          <span className="absolute left-0 top-12 z-20 grid w-[264px] grid-cols-6 gap-1 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl" data-testid="icon-grid">
            {CART_MENU_ICON_KEYS.map((k) => {
              const I = CART_MENU_ICONS[k];
              return (
                <button key={k} type="button" title={k.replace(/_/g, ' ')} aria-label={k.replace(/_/g, ' ')} onClick={() => { onPick(k); setOpen(false); }} className={`flex h-10 w-10 items-center justify-center rounded-lg ${k === value ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-slate-100'}`}>
                  <I size={18} />
                </button>
              );
            })}
          </span>
        </>
      )}
    </span>
  );
};

const CartMenu = () => {
  const [defaults, setDefaults] = useState(null);
  const [main, setMain] = useState(null);
  const [tabs, setTabs] = useState({});
  const [scope, setScope] = useState('all'); // 'all' | tab key
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data, error: err } = await settingsApi.getAll();
      if (cancelled) return;
      const def = data?.defaults?.cartMenu;
      if (err || !def) setError(err || 'Could not load the menu settings');
      else {
        const saved = data.settings?.cartMenu;
        setDefaults(def);
        setMain(mergeMenu(def, saved));
        setTabs(Object.fromEntries(Object.entries(saved?.tabs || {}).filter(([k]) => TABS.some((t) => t.key === k)).map(([k, m]) => [k, mergeMenu(def, m)])));
      }
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, []);

  const hasOwn = scope !== 'all' && Boolean(tabs[scope]);
  const menu = scope === 'all' ? main : tabs[scope] || main;
  const editable = scope === 'all' || hasOwn;

  const update = (fn) => {
    if (scope === 'all') setMain((m) => { const next = clone(m); fn(next); return next; });
    else setTabs((t) => ({ ...t, [scope]: (() => { const next = clone(t[scope]); fn(next); return next; })() }));
  };
  const patchItem = (gi, ii, patch) => update((m) => { Object.assign(m.groups[gi].items[ii], patch); });
  const swap = (list, i, j) => { if (j < 0 || j >= list.length) return; [list[i], list[j]] = [list[j], list[i]]; };

  const customise = () => setTabs((t) => ({ ...t, [scope]: clone(main) }));
  const useMain = () => {
    if (!window.confirm('This cart will use the "All carts" menu again. Its own menu is removed when you press Save.')) return;
    setTabs((t) => { const next = { ...t }; delete next[scope]; return next; });
  };
  const resetCurrent = () => {
    if (!window.confirm('Put this menu back to the standard one?')) return;
    update((m) => { Object.assign(m, mergeMenu(defaults, null)); });
    toast('Reset — press Save to apply');
  };

  const save = async () => {
    setSaving(true);
    const { error: err } = await settingsApi.update({ cartMenu: { ...clone(main), tabs: clone(tabs) } });
    setSaving(false);
    if (err) toast.error(err); else toast.success('Saved — the cart menu updates for customers within a minute');
  };

  if (loading) return <div className="flex items-center gap-2 p-10 text-slate-500"><Loader2 className="animate-spin" size={18} /> Loading…</div>;
  if (error) return <div className="m-6 rounded-xl border border-red-100 bg-red-50 p-4 text-sm font-bold text-red-600">{error}</div>;

  return (
    <div className="mx-auto max-w-3xl space-y-5 p-4 pb-28 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-slate-900">Cart 3-dots Menu</h1>
          <p className="mt-1 text-sm font-medium text-slate-500">Choose what the 3-dots menu on the cart page shows: turn rows on or off, move them, and change their icon and text.</p>
        </div>
        <button type="button" onClick={save} disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-bold text-white disabled:opacity-60">
          {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />} Save
        </button>
      </div>

      <div className={card}>
        <p className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">Which cart?</p>
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Cart">
          {[{ key: 'all', label: 'All carts' }, ...TABS].map((t) => (
            <button key={t.key} type="button" role="tab" aria-selected={scope === t.key} onClick={() => setScope(t.key)} className={`rounded-full px-3.5 py-1.5 text-xs font-bold ${scope === t.key ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600'}`}>
              {t.label}{t.key !== 'all' && tabs[t.key] ? ' •' : ''}
            </button>
          ))}
        </div>
        {scope !== 'all' && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-amber-50 px-3 py-2">
            <p className="text-xs font-semibold text-amber-800">
              {hasOwn ? 'This cart has its own menu.' : 'This cart uses the "All carts" menu.'}
            </p>
            {hasOwn
              ? <button type="button" onClick={useMain} className="text-xs font-bold text-amber-900 underline">Use the &quot;All carts&quot; menu instead</button>
              : <button type="button" onClick={customise} className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-bold text-white">Make a different menu for this cart</button>}
          </div>
        )}
      </div>

      {editable ? (
        <>
          <div className={`${card} space-y-4`}>
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-slate-900">Show the 3-dots button on the cart</p>
                <p className="text-xs text-slate-500">Off hides the button and the whole menu.</p>
              </div>
              <Switch on={menu.enabled} onChange={(v) => update((m) => { m.enabled = v; })} label="Show the 3-dots button" />
            </div>
            <label className="block">
              <span className="mb-1 block text-xs font-bold text-slate-500">Menu heading</span>
              <input className={field} maxLength={40} value={menu.title} onChange={(e) => update((m) => { m.title = e.target.value; })} />
            </label>
          </div>

          <div className={menu.enabled ? 'space-y-5' : 'pointer-events-none space-y-5 opacity-50'} aria-disabled={!menu.enabled}>
            {menu.groups.map((g, gi) => (
              <section key={g.key} className={card} data-testid="menu-group">
                <div className="mb-3 flex items-center gap-3">
                  <Arrows label={`${g.title || 'bottom buttons'} group`} canUp={gi > 0} canDown={gi < menu.groups.length - 1} onUp={() => update((m) => swap(m.groups, gi, gi - 1))} onDown={() => update((m) => swap(m.groups, gi, gi + 1))} />
                  {g.key === 'bottom' ? (
                    <p className="text-sm font-extrabold text-slate-900">Buttons at the bottom <span className="font-semibold text-slate-500">(always last in the menu)</span></p>
                  ) : (
                    <label className="flex-1">
                      <span className="sr-only">Group heading</span>
                      <input className={`${field} uppercase`} maxLength={40} value={g.title} onChange={(e) => update((m) => { m.groups[gi].title = e.target.value; })} />
                    </label>
                  )}
                </div>

                <ul className="space-y-3">
                  {g.items.map((it, ii) => (
                    <li key={it.key} data-testid="menu-row" className={`flex items-start gap-3 rounded-2xl border p-3 ${it.enabled ? 'border-slate-200 bg-white' : 'border-slate-100 bg-slate-50'}`}>
                      <Arrows label={it.label} canUp={ii > 0} canDown={ii < g.items.length - 1} onUp={() => update((m) => swap(m.groups[gi].items, ii, ii - 1))} onDown={() => update((m) => swap(m.groups[gi].items, ii, ii + 1))} />
                      <IconPicker value={it.icon} label={it.label} onPick={(k) => patchItem(gi, ii, { icon: k })} />
                      <div className={`min-w-0 flex-1 space-y-1.5 ${it.enabled ? '' : 'opacity-55'}`}>
                        <input aria-label={`Text of ${it.key}`} className={field} maxLength={40} value={it.label} onChange={(e) => patchItem(gi, ii, { label: e.target.value })} />
                        <input aria-label={`Sub text of ${it.key}`} className={`${field} !font-medium !text-slate-600`} maxLength={80} placeholder="Sub text (optional)" value={it.sub} onChange={(e) => patchItem(gi, ii, { sub: e.target.value })} />
                      </div>
                      <div className="flex flex-col items-center gap-1 pt-1">
                        <Switch on={it.enabled} onChange={(v) => patchItem(gi, ii, { enabled: v })} label={`Show ${it.label}`} />
                        <span className="text-[10px] font-bold text-slate-400">{it.enabled ? 'On' : 'Off'}</span>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>

          <div className="flex justify-end">
            <button type="button" onClick={resetCurrent} className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold text-slate-500 hover:bg-slate-100">
              <RotateCcw size={14} /> Reset this menu to standard
            </button>
          </div>
        </>
      ) : (
        <p className="rounded-2xl border border-dashed border-slate-300 p-6 text-center text-sm font-semibold text-slate-500">
          To change the menu of only this cart, press &quot;Make a different menu for this cart&quot;. Until then it follows &quot;All carts&quot;.
        </p>
      )}
    </div>
  );
};

export default CartMenu;
