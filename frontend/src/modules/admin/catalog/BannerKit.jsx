import { useState } from 'react';
import { bannersApi } from '../services/api';
import Modal from '../components/ui/Modal';
import { uploadCmsImage } from '../../../shared/services/uploadService';
import { clearPublicCache } from '../../../shared/api/publicCache';
import { idOf, useBannerActions } from './useBannerActions';
import { BANNER_RATIOS, groupRatio, isPortraitRatio, ratioCss } from '../../../shared/utils/bannerRatio';
import { Plus, Trash2, Edit2, Eye, EyeOff, Save, Loader2, Upload, ImagePlus, X } from 'lucide-react';
import toast from 'react-hot-toast';

/**
 * Shared pieces of the Banner Manager (Home & Cart, Category page, Sub-category page):
 *  - <BannerBox>          one box that shows ALL banners of one place together (count + shape), with always-visible
 *                         Hide / Edit / Delete under every banner.
 *  - <AddBannersDialog>   the ONE "Add banner" dialog of a page: pick the place in a dropdown, see the banners already there
 *                         (editable, hide, delete), choose the shape, upload new ones (many at once or "Add another").
 */

const inputCls = 'w-full border rounded-xl px-3 py-2 text-sm font-bold outline-none';
const labelCls = 'text-[10px] font-black uppercase tracking-widest text-slate-400';
let rowSeq = 0;
const newRow = (extra = {}) => ({ key: `r${rowSeq += 1}`, imageUrl: '', title: '', linkUrl: '', uploading: false, ...extra });
const nameFromFile = (file) => String(file?.name || '').replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
const shapeLabel = (r) => BANNER_RATIOS.find((x) => x.id === r)?.label || null;

/** Small always-visible action buttons for one existing banner. */
const RowActions = ({ banner, onToggle, onEdit, onDelete, size = 14 }) => (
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
    {onEdit && (
      <button type="button" onClick={() => onEdit(banner)} data-testid="banner-edit" aria-label="Edit banner" title="Edit" className="p-1.5 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200">
        <Edit2 size={size} />
      </button>
    )}
    <button type="button" onClick={() => onDelete(banner)} data-testid="banner-delete" aria-label="Delete banner" title="Delete" className="p-1.5 rounded-lg bg-red-50 text-red-500 hover:bg-red-100">
      <Trash2 size={size} />
    </button>
  </div>
);

/** One box for one place: every banner of it side by side in ONE div, with a count. */
export const BannerBox = ({ testId, title, hint, banners = [], defaultRatio = null, onChanged, onEdit, confirmHide = false }) => {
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
        <p className="px-4 py-6 text-center text-slate-400 text-sm font-bold">Nothing here yet — use “Add banner” above.</p>
      ) : (
        <div className="p-4 flex gap-3 overflow-x-auto" data-testid={`${testId}-strip`}>
          {sorted.map((b) => (
            <div key={idOf(b)} data-testid={`${testId}-item`} className="flex-shrink-0 space-y-1.5" style={{ width: isPortraitRatio(shown) ? 120 : 200 }}>
              <div className="relative w-full overflow-hidden rounded-xl bg-slate-100 border border-slate-100" style={{ aspectRatio: ratioCss(shown) }}>
                <img src={b.imageUrl} alt={b.title} className={`w-full h-full object-cover ${b.isActive === false ? 'opacity-40 grayscale' : ''}`} />
              </div>
              <p className="text-[10px] font-bold text-slate-500 truncate" title={b.title}>{b.title}</p>
              <RowActions banner={b} onToggle={toggle} onEdit={onEdit} onDelete={askDelete} size={12} />
            </div>
          ))}
        </div>
      )}
      {deleteDialog}
    </section>
  );
};

/**
 * The page's single "Add banner" dialog. `targetValue` / `onTargetChange` / `targetOptions` is the place dropdown
 * (Home slider / Cart slider, or which category); `banners` are the ones already in the chosen place.
 * Re-mount it (key) when the place changes so the shape follows the chosen place.
 */
export const AddBannersDialog = ({
  testId, isOpen, onClose, title = 'Add banner',
  targetLabel = 'Where should these banners show?',
  targetOptions = [], targetValue, onTargetChange,
  banners = [], defaultRatio = null, defaultLabel = 'Original layout',
  makePayload, onChanged, confirmHide = false, loading = false,
  linkPlaceholder = 'Link when tapped (optional) e.g. /vendor/home',
}) => (
  isOpen && loading ? (
    <Modal isOpen onClose={onClose} title={title} size="xl">
      <div className="flex justify-center py-16 text-slate-400 gap-2"><Loader2 className="animate-spin" /> Loading...</div>
    </Modal>
  ) : isOpen ? (
    <DialogBody
      key={String(targetValue)}
      {...{ testId, onClose, title, targetLabel, targetOptions, targetValue, onTargetChange, banners, defaultRatio, defaultLabel, makePayload, onChanged, confirmHide, linkPlaceholder }}
    />
  ) : null
);

const DialogBody = ({
  testId, onClose, title, targetLabel, targetOptions, targetValue, onTargetChange,
  banners, defaultRatio, defaultLabel, makePayload, onChanged, confirmHide, linkPlaceholder,
}) => {
  const existing = [...banners].sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
  const savedRatio = groupRatio(banners);
  const [ratio, setRatio] = useState(savedRatio || '');
  const [rows, setRows] = useState([newRow()]);
  const [edits, setEdits] = useState({});               // id -> { title, linkUrl, imageUrl } changed on existing banners
  const [saving, setSaving] = useState(false);
  const { toggle, askDelete, deleteDialog } = useBannerActions({ onChanged, confirmHide });

  const shape = ratio || defaultRatio || '16:9';
  const info = BANNER_RATIOS.find((r) => r.id === ratio);
  const thumbCls = isPortraitRatio(shape) ? 'w-20' : 'w-36';
  const patchRow = (key, patch) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const editOf = (b) => ({ title: b.title || '', linkUrl: b.linkUrl || '', imageUrl: b.imageUrl || '', ...(edits[idOf(b)] || {}) });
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
    const changedExisting = existing.filter((b) => {
      const e = edits[idOf(b)];
      return e && (e.title !== (b.title || '') || e.linkUrl !== (b.linkUrl || '') || e.imageUrl !== (b.imageUrl || ''));
    });
    const reshape = existing.length > 0 && (ratio || null) !== (savedRatio || null);
    if (!ready.length && !changedExisting.length && !reshape) return toast.error('Upload at least one new banner image');
    setSaving(true);
    const failures = [];
    const base = existing.reduce((m, b) => Math.max(m, (b.sortOrder || 0) + 1), 0);
    for (let i = 0; i < ready.length; i += 1) {
      const r = ready[i];
      const payload = { ...makePayload({ ...r, title: r.title.trim() || `Banner ${existing.length + i + 1}` }, base + i), aspectRatio: ratio || null };
      const result = await bannersApi.create(payload);
      if (result.error) failures.push(result.error);
    }
    // Existing banners: text / image edits, and the one shape of the whole place.
    await Promise.all(existing.map(async (b) => {
      const e = edits[idOf(b)];
      const patch = {};
      if (e && e.title !== (b.title || '')) patch.title = e.title.trim() || b.title;
      if (e && e.linkUrl !== (b.linkUrl || '')) patch.linkUrl = e.linkUrl || null;
      if (e && e.imageUrl !== (b.imageUrl || '')) patch.imageUrl = e.imageUrl;
      if (reshape) patch.aspectRatio = ratio || null;
      if (!Object.keys(patch).length) return;
      const result = await bannersApi.update(idOf(b), patch);
      if (result.error) failures.push(result.error);
    }));
    setSaving(false);
    clearPublicCache();
    onChanged?.();
    if (failures.length) return toast.error(failures[0]);
    const parts = [];
    if (ready.length) parts.push(`${ready.length} banner${ready.length > 1 ? 's' : ''} added`);
    if (changedExisting.length || reshape) parts.push('existing banners updated');
    toast.success(parts.join(', '));
    onClose();
  };

  const newCount = rows.filter((r) => r.imageUrl).length;

  return (
    <>
    <Modal isOpen onClose={() => !saving && onClose()} title={title} size="xl">
      <div className="space-y-5" data-testid={`${testId}-dialog`}>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <label className="space-y-1">
            <span className={labelCls}>{targetLabel}</span>
            <select data-testid={`${testId}-target`} value={targetValue} onChange={(e) => onTargetChange(e.target.value)} className="block w-full border rounded-xl px-3 py-2.5 text-sm font-black bg-white outline-none">
              {targetOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </label>
          <label className="space-y-1">
            <span className={labelCls}>Shape of the banners here</span>
            <select data-testid={`${testId}-ratio`} value={ratio} onChange={(e) => setRatio(e.target.value)} className="block w-full border rounded-xl px-3 py-2.5 text-sm font-black bg-white outline-none">
              <option value="">{defaultRatio ? `Default (${defaultRatio})` : defaultLabel}</option>
              {BANNER_RATIOS.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
            </select>
          </label>
        </div>
        {info && <p className="text-[11px] font-bold text-slate-500 -mt-2">Best image size: {info.size}. Every banner in this place uses this shape.</p>}

        <div className="space-y-2" data-testid={`${testId}-existing`}>
          <h3 className={labelCls}>Already added here ({existing.length})</h3>
          {existing.length === 0 && <p className="px-4 py-3 rounded-xl bg-slate-50 text-sm font-bold text-slate-400">No banners here yet.</p>}
          {existing.map((b) => {
            const e = editOf(b);
            return (
              <div key={idOf(b)} data-testid={`${testId}-existing-row`} className={`flex gap-3 items-start p-3 border rounded-xl ${b.isActive === false ? 'border-slate-200 bg-slate-50' : 'border-green-100'}`}>
                <label className={`relative flex-shrink-0 overflow-hidden rounded-lg bg-slate-100 cursor-pointer ${thumbCls}`} style={{ aspectRatio: ratioCss(shape) }} title="Click to replace the image">
                  <img src={e.imageUrl} alt="" className={`absolute inset-0 w-full h-full object-cover ${b.isActive === false ? 'opacity-40 grayscale' : ''}`} />
                  <input type="file" accept="image/*" className="hidden" onChange={async (ev) => { const f = ev.target.files?.[0]; ev.target.value = ''; if (!f) return; const url = await uploadInto(() => {}, f); if (url) patchExisting(b, { imageUrl: url }); }} />
                </label>
                <div className="flex-1 min-w-0 space-y-2">
                  <input value={e.title} onChange={(ev) => patchExisting(b, { title: ev.target.value })} placeholder="Name (only for you)" className={inputCls} />
                  <input value={e.linkUrl} onChange={(ev) => patchExisting(b, { linkUrl: ev.target.value })} placeholder={linkPlaceholder} className={inputCls} />
                </div>
                <RowActions banner={b} onToggle={toggle} onDelete={askDelete} />
              </div>
            );
          })}
        </div>

        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className={labelCls}>New banners</h3>
            <label className="flex items-center gap-2 px-4 py-2 bg-slate-100 rounded-xl cursor-pointer text-[10px] font-black uppercase tracking-widest">
              <ImagePlus size={14} /> Select many images
              <input type="file" accept="image/*" multiple data-testid={`${testId}-multi`} className="hidden" onChange={(e) => { addFiles(e.target.files); e.target.value = ''; }} />
            </label>
          </div>
          <div className="space-y-3 max-h-[34vh] overflow-y-auto pr-1">
            {rows.map((r, i) => (
              <div key={r.key} data-testid={`${testId}-row`} className="flex gap-3 items-start p-3 border border-slate-100 rounded-xl">
                <label className={`relative flex-shrink-0 overflow-hidden rounded-lg bg-slate-100 border border-dashed border-slate-300 cursor-pointer flex items-center justify-center text-slate-400 ${thumbCls}`} style={{ aspectRatio: ratioCss(shape) }} aria-label={`Image ${i + 1}`}>
                  {r.imageUrl ? <img src={r.imageUrl} alt="" className="absolute inset-0 w-full h-full object-cover" /> : r.uploading ? <Loader2 size={18} className="animate-spin" /> : <Upload size={18} />}
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) uploadInto((p) => patchRow(r.key, { ...p, ...(p.imageUrl && !r.title ? { title: nameFromFile(f) } : {}) }), f); }} />
                </label>
                <div className="flex-1 min-w-0 space-y-2">
                  <input value={r.title} onChange={(e) => patchRow(r.key, { title: e.target.value })} placeholder="Name (only for you)" className={inputCls} />
                  <input value={r.linkUrl} onChange={(e) => patchRow(r.key, { linkUrl: e.target.value })} placeholder={linkPlaceholder} className={inputCls} />
                </div>
                <button type="button" onClick={() => setRows((rs) => (rs.length > 1 ? rs.filter((x) => x.key !== r.key) : [newRow()]))} aria-label="Remove this row" className="p-1.5 text-slate-400 hover:text-red-500"><X size={16} /></button>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <button type="button" onClick={() => setRows((rs) => [...rs, newRow()])} data-testid={`${testId}-another`} className="flex items-center gap-2 px-4 py-2.5 border-2 border-dashed border-slate-300 rounded-xl text-[10px] font-black uppercase tracking-widest text-slate-600 hover:border-slate-500">
            <Plus size={14} /> Add another
          </button>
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
