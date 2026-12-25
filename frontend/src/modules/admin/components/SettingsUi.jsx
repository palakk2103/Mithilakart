// Building blocks of Admin → Platform Settings. They live outside the page on purpose: a component
// declared inside it is remounted on every keystroke, and the input loses focus after one character.

/** One clearly separated card of related settings. */
export const Group = ({ title, description, children }) => (
  <section className="bg-white rounded-3xl border border-slate-100 shadow-sm p-5 sm:p-8" data-testid="settings-group" data-title={title || undefined}>
    {title && <h3 className="text-[12px] font-black text-slate-900 uppercase tracking-widest mb-1">{title}</h3>}
    {description && <p className="text-xs text-slate-500 mb-4">{description}</p>}
    <div className={title && !description ? 'mt-4' : undefined}>{children}</div>
  </section>
);

export const TextField = ({ label, value, onChange, hint, ...props }) => (
  <div className="space-y-2">
    <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-widest block">{label}</label>
    <input type="text" aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className="w-full bg-slate-50 border border-slate-100 rounded-xl py-4 px-6 text-sm font-bold outline-none" {...props} />
    {hint && <p className="text-[11px] text-slate-400 font-semibold normal-case tracking-normal">{hint}</p>}
  </div>
);

export const NumberField = ({ label, value, onChange, suffix = '' }) => (
  <div className="space-y-2">
    <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-widest block">{label}</label>
    <div className="flex items-center gap-2 bg-slate-50 border border-slate-100 rounded-xl py-4 px-6">
      {suffix === '₹' && <span className="text-xs font-black text-slate-400">₹</span>}
      <input type="number" min="0" aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className="w-full min-w-0 bg-transparent text-sm font-bold outline-none" />
      {suffix && suffix !== '₹' && <span className="text-xs font-black text-slate-400">{suffix}</span>}
    </div>
  </div>
);

export const Toggle = ({ checked, onChange, label, hint }) => (
  <div className="flex items-center justify-between gap-4 p-4 bg-slate-50 rounded-2xl border border-slate-100">
    <div>
      <p className="text-[11px] font-black text-slate-900 uppercase tracking-tight">{label}</p>
      {hint && <p className="text-[11px] text-slate-500 font-medium mt-0.5">{hint}</p>}
    </div>
    <button
      type="button"
      role="switch"
      aria-checked={Boolean(checked)}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`w-12 h-6 flex-shrink-0 rounded-full relative transition-all ${checked ? 'bg-blue-600' : 'bg-slate-300'}`}
    >
      <span className={`absolute top-1 w-4 h-4 bg-white rounded-full shadow-sm transition-all ${checked ? 'right-1' : 'left-1'}`} />
    </button>
  </div>
);
