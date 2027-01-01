import { useEffect, useState } from 'react';
import { bannersApi } from '../services/api';
import Modal from '../components/ui/Modal';
import { uploadCmsImage } from '../../../shared/services/uploadService';
import { clearPublicCache } from '../../../shared/api/publicCache';
import { idOf, useBannerActions } from './useBannerActions';
import { BANNER_RATIOS, groupRatio, isPortraitRatio, ratioCss } from '../../../shared/utils/bannerRatio';
import SearchableSelect from '../components/ui/SearchableSelect';
import { Plus, Trash2, Eye, EyeOff, Save, Loader2, Upload, ImagePlus, X, ChevronUp, ChevronDown, SlidersHorizontal, Settings } from 'lucide-react';
import toast from 'react-hot-toast';

/**
 * Shared pieces of the Banner Manager (Landing Pages, Category page, Sub-category page):
 *  - <BannerBox>            one box that shows ALL banners of one place together (count + shape). Under every banner: Hide/Live and
 *                           Delete. Clicking a banner opens the Manage dialog on it.
 *  - <ManageBannersDialog>  the one banner popup of a page, in two forms:
 *                           "Create Banner" (createOnly): starts empty; choose the place and shape, upload one or many images.
 *                           "Manage Banners": only the banners already in that box (name, link, image, order, "More options",
 *                           shape, hide, delete).
 */

const inputCls = 'w-full border rounded-xl px-3 py-2 text-sm font-bold outline-none';
const labelCls = 'text-[10px] font-black uppercase tracking-widest text-slate-400';
let rowSeq = 0;
const newRow = (extra = {}) => ({ key: `r${rowSeq += 1}`, imageUrl: '', title: '', linkUrl: '', uploading: false, ...extra });
const nameFromFile = (file) => String(file?.name || '').replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
const toLocalInput = (d) => (d ? new Date(d).toISOString().slice(0, 16) : '');
const fromLocalInput = (v) => (v ? new Date(v).toISOString() : null);
const shapeLabel = (r) => BANNER_RATIOS.find((x) => x.id === r)?.label || null;

/** Small always-visible action buttons for one existing banner. */
const RowActions = ({ banner, onToggle, onDelete, size = 14 }) => (
  <div className="flex items-center gap-1.5">
    <button
      type="button"
      onClick={() => onToggle(banner)}
      data-testid="banner-toggle"
      aria-label={banner.isActive !== false ? 'Hide banner' : 'Show banner'}
      title={banner.isActive !== false ? 'Live — click to hide' : 'Hidden — click to show'}
      className={`flex items-center gap-1 px-2 py-1.5 rounded-lg text-[10px] font-black uppercase ${banner.isActive !== false ? 'bg-green-50 text-green-700' : 'bg-slate-200 text-slate-600'}`}
    >
      {banner.isActive !== false ? <Eye size={size} /> : <EyeOff size={size} />}
      {banner.isActive !== false ? 'Live' : 'Hidden'}
    </button>
    <button type="button" onClick={() => onDelete(banner)} data-testid="banner-delete" aria-label="Delete banner" title="Delete" className="p-1.5 rounded-lg bg-red-50 text-red-500 hover:bg-red-100">
      <Trash2 size={size} />
    </button>
  </div>
);

/** One box for one place: every banner of it side by side in ONE div, with a count. */
export const BannerBox = ({ testId, title, hint, banners = [], defaultRatio = null, onChanged, onManage, confirmHide = false, manageButton = false }) => {
  const { toggle, askDelete, deleteDialog } = useBannerActions({ onChanged, confirmHide });
  const sorted = [...banners].sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
  const saved = groupRatio(banners);
  const shown = saved || defaultRatio || '16:9';
  const live = banners.filter((b) => b.isActive !== false).length;

  return (
    <section data-testid={testId} className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-slate-50 border-b border-slate-100">
        <div className="min-w-0">
          <h2 className="font-black text-sm uppercase tracking-widest text-slate-800">{title}</h2>
          {hint && <p className="text-[11px] font-bold text-slate-400 mt-0.5">{hint}</p>}
        </div>
        <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest">
          <span data-testid={`${testId}-count`} className={`px-2.5 py-1 rounded-full ${banners.length ? 'bg-slate-900 text-white' : 'bg-slate-200 text-slate-500'}`}>
            {banners.length === 0 ? 'No banners' : `${banners.length} banner${banners.length > 1 ? 's' : ''}`}
          </span>
          {banners.length > 0 && live !== banners.length && <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800">{live} live</span>}
          <span className="px-2.5 py-1 rounded-full bg-blue-50 text-blue-700">{shapeLabel(saved) || (defaultRatio ? `Default ${defaultRatio}` : 'Original layout')}</span>
        </div>
      </div>

      {sorted.length === 0 ? (
        <p className="px-4 py-6 text-center text-slate-400 text-sm font-bold">Nothing here yet — use {manageButton ? '“Create Banner” above' : '“Manage banners” above'}.</p>
      ) : (
        <div className="p-4 flex gap-3 overflow-x-auto" data-testid={`${testId}-strip`}>
          {sorted.map((b) => (
            <div key={idOf(b)} data-testid={`${testId}-item`} className="flex-shrink-0 space-y-1.5" style={{ width: isPortraitRatio(shown) ? 120 : 200 }}>
              <button type="button" onClick={() => onManage?.(b)} data-testid="banner-open" title="Click to manage" className="block relative w-full overflow-hidden rounded-xl bg-slate-100 border border-slate-100 hover:ring-2 hover:ring-slate-400" style={{ aspectRatio: ratioCss(shown) }}>
                <img src={b.imageUrl} alt={b.title} className={`w-full h-full object-cover ${b.isActive === false ? 'opacity-40 grayscale' : ''}`} />
              </button>
              <p className="text-[10px] font-bold text-slate-500 truncate" title={b.title}>{b.title}</p>
              <RowActions banner={b} onToggle={toggle} onDelete={askDelete} size={12} />
            </div>
          ))}
        </div>
      )}
      {manageButton && sorted.length > 0 && (
        <div className="flex justify-center px-4 pt-3 pb-4">
          <button type="button" onClick={() => onManage?.()} data-testid={`${testId}-manage`} className="flex items-center gap-2 px-8 py-2.5 rounded-full bg-green-700 text-white text-xs font-black hover:bg-green-800">
            <Settings size={15} /> Manage Banners
          </button>
        </div>
      )}
      {deleteDialog}
    </section>
  );
};

/**
 * The page's single "Manage banners" dialog. `targetValue` / `onTargetChange` / `targetOptions` is the place dropdown
 * (Home slider / Cart slider, or which category); `banners` are the ones already in the chosen place.
 * Re-mount it (key) when the place changes so the shape follows the chosen place.
 */
export const ManageBannersDialog = ({
  testId, isOpen, onClose, title = 'Manage banners', focusId = null,
  fields = ['subtitle', 'ctaText', 'mobileImageUrl', 'dates'],
  targetLabel = 'Where should these banners show?',
  targetOptions = [], targetValue, onTargetChange,
  banners = [], defaultRatio = null, defaultLabel = 'Original layout',
  makePayload, onChanged, confirmHide = false, loading = false,
  linkPlaceholder = 'Link when tapped (optional) e.g. /vendor/home',
  createOnly = false, // "Create Banner": only add new ones; otherwise only the banners already in this place
  notReady = false, // creating: what the chosen place already holds is still loading
}) => (
  isOpen && loading ? (
    <Modal isOpen onClose={onClose} title={title} size="xl">
      <div className="flex justify-center py-16 text-slate-400 gap-2"><Loader2 className="animate-spin" /> Loading...</div>
    </Modal>
  ) : isOpen ? (
    <DialogBody
      key={createOnly ? 'create' : String(targetValue)} // creating: images already picked stay when the place is changed
      {...{ testId, onClose, title, focusId, fields, targetLabel, targetOptions, targetValue, onTargetChange, banners, defaultRatio, defaultLabel, makePayload, onChanged, confirmHide, linkPlaceholder, createOnly, notReady }}
    />
  ) : null
);

const DialogBody = ({
  testId, onClose, title, focusId, fields, targetLabel, targetOptions, targetValue, onTargetChange,
  banners, defaultRatio, defaultLabel, makePayload, onChanged, confirmHide, linkPlaceholder, createOnly, notReady,
}) => {
  const initial = [...banners].sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
  const [order, setOrder] = useState(() => initial.map(idOf));
  const [openMore, setOpenMore] = useState({});
  const byId = new Map(banners.map((b) => [idOf(b), b]));
  // Order the admin arranged (a banner that was deleted meanwhile drops out; a newly arrived one goes last).
  const existing = createOnly ? initial : [...order.filter((id) => byId.has(id)), ...banners.map(idOf).filter((id) => !order.includes(id))].map((id) => byId.get(id));
  const reordered = existing.some((b, i) => idOf(b) !== idOf(initial[i]));
  const savedRatio = groupRatio(banners);
  const [pickedRatio, setRatio] = useState(null); // null = not chosen here: the place keeps its saved shape
  const ratio = pickedRatio ?? savedRatio ?? '';
  const [rows, setRows] = useState([newRow()]);
  const [edits, setEdits] = useState({});               // id -> { title, linkUrl, imageUrl } changed on existing banners
  const [saving, setSaving] = useState(false);
  const { toggle, askDelete, deleteDialog } = useBannerActions({ onChanged, confirmHide });

  const shape = ratio || defaultRatio || '16:9';
  const info = BANNER_RATIOS.find((r) => r.id === ratio);
  const thumbCls = isPortraitRatio(shape) ? 'w-20' : 'w-36';
  const patchRow = (key, patch) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const baseOf = (b) => ({ title: b.title || '', linkUrl: b.linkUrl || '', imageUrl: b.imageUrl || '', subtitle: b.subtitle || '', ctaText: b.ctaText || '', mobileImageUrl: b.mobileImageUrl || '', startDate: b.startDate || '', endDate: b.endDate || '' });
  const editOf = (b) => ({ ...baseOf(b), ...(edits[idOf(b)] || {}) });
  const move = (b, dir) => setOrder(() => { const ids = existing.map(idOf); const at = ids.indexOf(idOf(b)); const to = at + dir; if (to < 0 || to >= ids.length) return ids; [ids[at], ids[to]] = [ids[to], ids[at]]; return ids; });
  useEffect(() => { if (focusId) document.querySelector(`[data-banner-id="${focusId}"]`)?.scrollIntoView({ block: 'center' }); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const patchExisting = (b, patch) => setEdits((e) => ({ ...e, [idOf(b)]: { ...editOf(b), ...patch } }));

  const uploadInto = async (apply, file) => {
    apply({ uploading: true });
    try {
      const url = await uploadCmsImage(file);
      apply({ imageUrl: url, uploading: false });
      return url;
    } catch (err) {
      toast.error(err.message || 'Upload failed');
      apply({ uploading: false });
      return null;
    }
  };

  const addFiles = (files) => {
    const list = Array.from(files || []);
    if (!list.length) return;
    const fresh = list.map((f) => ({ file: f, row: newRow({ uploading: true, title: nameFromFile(f) }) }));
    setRows((rs) => [...rs.filter((r) => r.imageUrl || r.uploading || r.title || r.linkUrl), ...fresh.map((x) => x.row)]);
    fresh.forEach(({ file, row }) => {
      uploadCmsImage(file)
        .then((url) => patchRow(row.key, { imageUrl: url, uploading: false }))
        .catch((err) => { toast.error(`${file.name}: ${err.message || 'Upload failed'}`); setRows((rs) => rs.filter((r) => r.key !== row.key)); });
    });
  };

  const save = async () => {
    const ready = rows.filter((r) => r.imageUrl.trim());
    if (rows.some((r) => r.uploading)) return toast.error('Wait for the uploads to finish');
    if (createOnly && !targetValue) return toast.error('Choose where the banners should show');
    if (createOnly && notReady) return toast.error('Still loading that place — try again in a moment');
    if (createOnly && !ready.length) return toast.error('Upload at least one banner image');
    const diffOf = (b, i) => {
      const e = edits[idOf(b)] || {};
      const base = baseOf(b);
      const patch = {};
      ['title', 'linkUrl', 'imageUrl', 'subtitle', 'ctaText', 'mobileImageUrl', 'startDate', 'endDate'].forEach((k) => {
        if (k in e && e[k] !== base[k]) patch[k] = k === 'title' ? (e[k].trim() || b.title) : (e[k] === '' && ['linkUrl', 'mobileImageUrl', 'startDate', 'endDate'].includes(k) ? null : e[k]);
      });
      if (reordered && (b.sortOrder || 0) !== i) patch.sortOrder = i;
      if (existing.length > 0 && (ratio || null) !== (savedRatio || null)) patch.aspectRatio = ratio || null;
      return patch;
    };
    const patches = existing.map((b, i) => [b, diffOf(b, i)]).filter(([, p]) => Object.keys(p).length);
    if (!ready.length && !patches.length) return toast.error('Nothing has changed yet');
    setSaving(true);
    const failures = [];
    const base = reordered ? existing.length : existing.reduce((m, x) => Math.max(m, (x.sortOrder || 0) + 1), 0);
    for (let i = 0; i < ready.length; i += 1) {
      const r = ready[i];
      const payload = { ...makePayload({ ...r, title: r.title.trim() || `Banner ${existing.length + i + 1}` }, base + i), aspectRatio: ratio || null };
      const result = await bannersApi.create(payload);
      if (result.error) failures.push(result.error);
    }
    // Existing banners: text / image / extra-field edits, new order, and the one shape of the whole place.
    await Promise.all(patches.map(async ([b, patch]) => {
      const result = await bannersApi.update(idOf(b), patch);
      if (result.error) failures.push(result.error);
    }));
    setSaving(false);
    clearPublicCache();
    onChanged?.();
    if (failures.length) return toast.error(failures[0]);
    const parts = [];
    if (ready.length) parts.push(`${ready.length} banner${ready.length > 1 ? 's' : ''} added`);
    if (patches.length) parts.push(`${patches.length} existing updated`);
    toast.success(parts.join(', '));
    onClose();
  };

  const newCount = rows.filter((r) => r.imageUrl).length;

  return (
    <>
    <Modal isOpen onClose={() => !saving && onClose()} title={title} size="xl">
      <div className="space-y-5" data-testid={`${testId}-dialog`}>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {/* Not <label>s: a label would pass a tap anywhere in the list on to the dropdown's button. */}
          {createOnly && <div className="space-y-1 min-w-0">
            <span className={labelCls}>{targetLabel}</span>
            <SearchableSelect testId={`${testId}-target`} ariaLabel={targetLabel} options={targetOptions} value={targetValue} onChange={onTargetChange} emptyLabel="Choose…" hideEmptyOption searchPlaceholder="Search…" />
          </div>}
          <div className="space-y-1 min-w-0">
            <span className={labelCls}>Shape of the banners here</span>
            <SearchableSelect testId={`${testId}-ratio`} ariaLabel="Shape of the banners here" options={BANNER_RATIOS.map((r) => ({ value: r.id, label: r.label }))} value={ratio} onChange={setRatio} emptyLabel={defaultRatio ? `Default (${defaultRatio})` : defaultLabel} searchPlaceholder="Search shape…" />
          </div>
        </div>
        {info && <p className="text-[11px] font-bold text-slate-500 -mt-2">Best image size: {info.size}. Every banner in this place uses this shape.</p>}
        {createOnly && existing.length > 0 && (ratio || null) !== (savedRatio || null) && (
          <p data-testid={`${testId}-shape-note`} className="px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold">
            This place already has {existing.length} banner{existing.length > 1 ? 's' : ''}. They will take the new shape too.
          </p>
        )}

        {!createOnly && <div className="space-y-2" data-testid={`${testId}-existing`}>
          <h3 className={labelCls}>Already added here ({existing.length})</h3>
          {existing.length === 0 && <p className="px-4 py-3 rounded-xl bg-slate-50 text-sm font-bold text-slate-400">No banners here yet.</p>}
          {existing.map((b, idx) => {
            const e = editOf(b);
            const more = Boolean(openMore[idOf(b)]);
            return (
              <div key={idOf(b)} data-banner-id={idOf(b)} data-testid={`${testId}-existing-row`} className={`p-3 border rounded-xl ${idOf(b) === focusId ? 'ring-2 ring-slate-900' : ''} ${b.isActive === false ? 'border-slate-200 bg-slate-50' : 'border-green-100'}`}>
                <div className="flex flex-wrap sm:flex-nowrap gap-3 items-start">
                  <div className="flex flex-col gap-1 flex-shrink-0">
                    <button type="button" onClick={() => move(b, -1)} disabled={idx === 0} data-testid="banner-up" aria-label="Move up" className="p-1 rounded-md bg-slate-100 disabled:opacity-30"><ChevronUp size={14} /></button>
                    <span className="text-[10px] font-black text-center text-slate-400">{idx + 1}</span>
                    <button type="button" onClick={() => move(b, 1)} disabled={idx === existing.length - 1} data-testid="banner-down" aria-label="Move down" className="p-1 rounded-md bg-slate-100 disabled:opacity-30"><ChevronDown size={14} /></button>
                  </div>
                  <label className={`relative flex-shrink-0 overflow-hidden rounded-lg bg-slate-100 cursor-pointer ${thumbCls}`} style={{ aspectRatio: ratioCss(shape) }} title="Click to replace the image">
                    <img src={e.imageUrl} alt="" className={`absolute inset-0 w-full h-full object-cover ${b.isActive === false ? 'opacity-40 grayscale' : ''}`} />
                    <input type="file" accept="image/*" className="hidden" onChange={async (ev) => { const f = ev.target.files?.[0]; ev.target.value = ''; if (!f) return; const url = await uploadInto(() => {}, f); if (url) patchExisting(b, { imageUrl: url }); }} />
                  </label>
                  <div className="order-last w-full sm:order-none sm:w-auto sm:flex-1 min-w-0 space-y-2">
                    <input value={e.title} onChange={(ev) => patchExisting(b, { title: ev.target.value })} placeholder="Name (only for you)" className={inputCls} />
                    <input value={e.linkUrl} onChange={(ev) => patchExisting(b, { linkUrl: ev.target.value })} placeholder={linkPlaceholder} className={inputCls} />
                    {fields.length > 0 && (
                      <button type="button" data-testid="banner-more" onClick={() => setOpenMore((m) => ({ ...m, [idOf(b)]: !m[idOf(b)] }))} className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-slate-500 hover:text-slate-900">
                        <SlidersHorizontal size={12} /> {more ? 'Hide options' : 'More options'}
                      </button>
                    )}
                  </div>
                  <div className="ml-auto sm:ml-0"><RowActions banner={b} onToggle={toggle} onDelete={askDelete} /></div>
                </div>
                {more && (
                  <div className="mt-3 pt-3 border-t border-slate-100 grid grid-cols-1 md:grid-cols-2 gap-3" data-testid="banner-more-fields">
                    {fields.includes('subtitle') && <label className="space-y-1"><span className={labelCls}>Subtitle (shown on the banner)</span><input data-field="subtitle" value={e.subtitle} onChange={(ev) => patchExisting(b, { subtitle: ev.target.value })} placeholder="Optional" className={inputCls} /></label>}
                    {fields.includes('ctaText') && <label className="space-y-1"><span className={labelCls}>Button text</span><input data-field="ctaText" value={e.ctaText} onChange={(ev) => patchExisting(b, { ctaText: ev.target.value })} placeholder="Optional, e.g. Shop now" className={inputCls} /></label>}
                    {fields.includes('mobileImageUrl') && (
                      <div className="space-y-1 md:col-span-2">
                        <span className={labelCls}>Phone image (optional — used on phones instead of the main image)</span>
                        <div className="flex items-center gap-3">
                          <label className="relative w-16 h-16 flex-shrink-0 overflow-hidden rounded-lg bg-slate-100 border border-dashed border-slate-300 cursor-pointer flex items-center justify-center text-slate-400">
                            {e.mobileImageUrl ? <img src={e.mobileImageUrl} alt="" className="absolute inset-0 w-full h-full object-cover" /> : <Upload size={16} />}
                            <input type="file" accept="image/*" data-field="mobileImageUrl" className="hidden" onChange={async (ev) => { const f = ev.target.files?.[0]; ev.target.value = ''; if (!f) return; const url = await uploadInto(() => {}, f); if (url) patchExisting(b, { mobileImageUrl: url }); }} />
                          </label>
                          {e.mobileImageUrl && <button type="button" onClick={() => patchExisting(b, { mobileImageUrl: '' })} className="text-[10px] font-black uppercase text-red-500">Remove</button>}
                        </div>
                      </div>
                    )}
                    {fields.includes('dates') && (
                      <>
                        <label className="space-y-1"><span className={labelCls}>Starts (optional)</span><input type="datetime-local" data-field="startDate" value={toLocalInput(e.startDate)} onChange={(ev) => patchExisting(b, { startDate: fromLocalInput(ev.target.value) || '' })} className={inputCls} /></label>
                        <label className="space-y-1"><span className={labelCls}>Ends (optional)</span><input type="datetime-local" data-field="endDate" value={toLocalInput(e.endDate)} onChange={(ev) => patchExisting(b, { endDate: fromLocalInput(ev.target.value) || '' })} className={inputCls} /></label>
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>}

        {createOnly && <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className={labelCls}>New banners</h3>
            <label className="flex items-center gap-2 px-4 py-2 bg-slate-100 rounded-xl cursor-pointer text-[10px] font-black uppercase tracking-widest">
              <ImagePlus size={14} /> Select many images
              <input type="file" accept="image/*" multiple data-testid={`${testId}-multi`} className="hidden" onChange={(e) => { addFiles(e.target.files); e.target.value = ''; }} />
            </label>
          </div>
          <div className="space-y-3 max-h-[34vh] overflow-y-auto pr-1">
            {rows.map((r, i) => (
              <div key={r.key} data-testid={`${testId}-row`} className="flex flex-wrap sm:flex-nowrap gap-3 items-start p-3 border border-slate-100 rounded-xl">
                <label className={`relative flex-shrink-0 overflow-hidden rounded-lg bg-slate-100 border border-dashed border-slate-300 cursor-pointer flex items-center justify-center text-slate-400 ${thumbCls}`} style={{ aspectRatio: ratioCss(shape) }} aria-label={`Image ${i + 1}`}>
                  {r.imageUrl ? <img src={r.imageUrl} alt="" className="absolute inset-0 w-full h-full object-cover" /> : r.uploading ? <Loader2 size={18} className="animate-spin" /> : <Upload size={18} />}
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) uploadInto((p) => patchRow(r.key, { ...p, ...(p.imageUrl && !r.title ? { title: nameFromFile(f) } : {}) }), f); }} />
                </label>
                <div className="order-last w-full sm:order-none sm:w-auto sm:flex-1 min-w-0 space-y-2">
                  <input value={r.title} onChange={(e) => patchRow(r.key, { title: e.target.value })} placeholder="Name (only for you)" className={inputCls} />
                  <input value={r.linkUrl} onChange={(e) => patchRow(r.key, { linkUrl: e.target.value })} placeholder={linkPlaceholder} className={inputCls} />
                </div>
                <button type="button" onClick={() => setRows((rs) => (rs.length > 1 ? rs.filter((x) => x.key !== r.key) : [newRow()]))} aria-label="Remove this row" className="ml-auto sm:ml-0 p-1.5 text-slate-400 hover:text-red-500"><X size={16} /></button>
              </div>
            ))}
          </div>
        </div>}

        <div className={`flex flex-wrap items-center gap-3 ${createOnly ? 'justify-between' : 'justify-end'}`}>
          {createOnly && <button type="button" onClick={() => setRows((rs) => [...rs, newRow()])} data-testid={`${testId}-another`} className="flex items-center gap-2 px-4 py-2.5 border-2 border-dashed border-slate-300 rounded-xl text-[10px] font-black uppercase tracking-widest text-slate-600 hover:border-slate-500">
            <Plus size={14} /> Add another
          </button>}
          <button type="button" onClick={save} disabled={saving} data-testid={`${testId}-save`} className="px-6 py-3 bg-slate-900 text-white rounded-xl text-xs font-black uppercase flex items-center gap-2 disabled:opacity-60">
            {saving ? <Loader2 className="animate-spin" size={16} /> : <Save size={16} />}
            {saving ? 'Saving...' : newCount ? `Save ${newCount} new banner${newCount > 1 ? 's' : ''}` : 'Save'}
          </button>
        </div>
      </div>
    </Modal>
    {deleteDialog}
    </>
  );
};
