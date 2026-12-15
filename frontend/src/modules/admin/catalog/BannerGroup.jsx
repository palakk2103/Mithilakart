import { useState } from 'react';
import { bannersApi } from '../services/api';
import Modal from '../components/ui/Modal';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import { uploadCmsImage } from '../../../shared/services/uploadService';
import { clearPublicCache } from '../../../shared/api/publicCache';
import { BANNER_RATIOS, groupRatio, isPortraitRatio, ratioCss, ratioValue } from '../../../shared/utils/bannerRatio';
import { Plus, Trash2, Edit2, Eye, EyeOff, Save, Loader2, Upload, ImagePlus, X } from 'lucide-react';
import toast from 'react-hot-toast';

const idOf = (o) => String(o?._id || o?.id || '');
const inputCls = 'w-full border rounded-xl px-3 py-2 text-sm font-bold outline-none';
const labelCls = 'text-[10px] font-black uppercase tracking-widest text-slate-400';
let rowSeq = 0;
const newRow = (extra = {}) => ({ key: `r${rowSeq += 1}`, imageUrl: '', title: '', linkUrl: '', uploading: false, ...extra });
const nameFromFile = (file) => String(file?.name || '').replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();

// Columns for the thumbnails: more of them when the banners are tall and narrow.
const gridCols = (ratio, fallback) => {
  const v = ratioValue(ratio || fallback);
  if (v !== null && v < 1) return 'grid-cols-3 md:grid-cols-5 lg:grid-cols-6';
  if (v !== null && v <= 1.4) return 'grid-cols-2 md:grid-cols-4';
  if (v !== null && v >= 1.9) return 'grid-cols-1 md:grid-cols-3';
  return 'grid-cols-2 md:grid-cols-3 lg:grid-cols-4';
};

/**
 * ONE box for a whole set of banners (e.g. "Home slider" of the Mithilakart tab):
 *  - every banner of the set is shown together, in the chosen shape (ratio),
 *  - "Add banners" opens one dialog where several images are uploaded at once (or one by one with "Add another"),
 *  - the shape (3:4, 16:9 ...) is picked once for the set and applied to all of its banners.
 * The panel gives `makePayload(row, index, ratio)` (which fields identify the set: flow, placement, category ...)
 * and `onChanged()` to reload; editing a single banner stays with the panel through `onEdit`.
 */
const BannerGroup = ({
  testId,
  title,
  hint,
  banners = [],
  defaultRatio = null,       // shape customers get when none is chosen (shown in the picker)
  defaultLabel = 'Original layout',
  makePayload,
  onChanged,
  onEdit,
  confirmHide = false,
  linkPlaceholder = 'Link when tapped (optional) e.g. /vendor/home',
}) => {
  const savedRatio = groupRatio(banners);
  const [pending, setPending] = useState(null);       // ratio chosen while the set is still empty
  const ratio = savedRatio ?? pending ?? '';
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState([]);
  const [modalRatio, setModalRatio] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const shownRatio = ratio || defaultRatio || '16:9';
  const sorted = [...banners].sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));

  const changed = () => { clearPublicCache(); onChanged?.(); };

  const pickRatio = async (next) => {
    if (!banners.length) { setPending(next || null); return; }
    const results = await Promise.all(banners.map((b) => bannersApi.update(idOf(b), { aspectRatio: next || null })));
    const failed = results.find((r) => r.error);
    if (failed) toast.error(failed.error);
    else toast.success(next ? `All ${banners.length} banner${banners.length > 1 ? 's' : ''} now ${next}` : 'Back to the original layout');
    changed();
  };

  const openAdd = () => {
    setRows([newRow()]);
    setModalRatio(ratio);
    setOpen(true);
  };

  const uploadInto = async (key, file) => {
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, uploading: true } : r)));
    try {
      const url = await uploadCmsImage(file);
      setRows((rs) => rs.map((r) => (r.key === key ? { ...r, imageUrl: url, uploading: false, title: r.title || nameFromFile(file) } : r)));
    } catch (err) {
      toast.error(err.message || 'Upload failed');
      setRows((rs) => rs.map((r) => (r.key === key ? { ...r, uploading: false } : r)));
    }
  };

  // Several files at once: the first fills an empty row, the rest get their own rows.
  const addFiles = (files) => {
    const list = Array.from(files || []);
    if (!list.length) return;
    const fresh = list.map((f) => ({ file: f, row: newRow({ uploading: true, title: nameFromFile(f) }) }));
    setRows((rs) => [...rs.filter((r) => r.imageUrl || r.uploading || r.title || r.linkUrl), ...fresh.map((x) => x.row)]);
    fresh.forEach(({ file, row }) => {
      uploadCmsImage(file)
        .then((url) => setRows((rs) => rs.map((r) => (r.key === row.key ? { ...r, imageUrl: url, uploading: false } : r))))
        .catch((err) => {
          toast.error(`${file.name}: ${err.message || 'Upload failed'}`);
          setRows((rs) => rs.filter((r) => r.key !== row.key));
        });
    });
  };

  const patchRow = (key, patch) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  const save = async () => {
    const ready = rows.filter((r) => r.imageUrl.trim());
    if (rows.some((r) => r.uploading)) return toast.error('Wait for the uploads to finish');
    if (!ready.length) return toast.error('Upload at least one banner image');
    setSaving(true);
    const base = banners.reduce((m, b) => Math.max(m, (b.sortOrder || 0) + 1), 0);
    const failures = [];
    // One after another so the sort order stays exactly as listed in the dialog.
    for (let i = 0; i < ready.length; i += 1) {
      const r = ready[i];
      const payload = {
        ...makePayload({ ...r, title: r.title.trim() || `Banner ${banners.length + i + 1}` }, base + i),
        aspectRatio: modalRatio || null,
      };
      const result = await bannersApi.create(payload);
      if (result.error) failures.push(result.error);
    }
    // Keep the whole set one shape: older banners follow the shape chosen now.
    if (!failures.length && banners.length && (modalRatio || null) !== (savedRatio || null)) {
      await Promise.all(banners.map((b) => bannersApi.update(idOf(b), { aspectRatio: modalRatio || null })));
    }
    setSaving(false);
    if (failures.length) toast.error(failures[0]);
    else toast.success(`${ready.length} banner${ready.length > 1 ? 's' : ''} added`);
    setPending(null);
    if (!failures.length) setOpen(false);
    changed();
  };

  const toggle = async (b) => {
    const hiding = b.isActive !== false;
    if (hiding && confirmHide && !window.confirm(`Hide "${b.title}" from the storefront?`)) return;
    const { error } = await bannersApi.update(idOf(b), { isActive: !hiding });
    if (error) return toast.error(error);
    toast.success(hiding ? 'Banner hidden' : 'Banner is live again');
    changed();
  };

  const remove = async () => {
    const { error } = await bannersApi.delete(idOf(deleteTarget));
    if (error) return toast.error(error);
    toast.success('Banner deleted');
    setDeleteTarget(null);
    changed();
  };

  const modalShape = modalRatio || defaultRatio || '16:9';
  const info = BANNER_RATIOS.find((r) => r.id === modalRatio);

  return (
    <section data-testid={testId} className="bg-white border border-slate-100 rounded-2xl shadow-sm p-4 md:p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-black text-sm uppercase tracking-widest text-slate-800">
            {title} <span className="text-slate-400">({banners.length})</span>
          </h2>
          {hint && <p className="text-[11px] font-bold text-slate-400 mt-0.5 max-w-xl">{hint}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2">
            <span className={labelCls}>Shape</span>
            <select
              data-testid={`${testId}-ratio`}
              value={ratio}
              onChange={(e) => pickRatio(e.target.value)}
              className="border rounded-xl px-3 py-2 text-xs font-black bg-white outline-none"
            >
              <option value="">{defaultRatio ? `Default (${defaultRatio})` : defaultLabel}</option>
              {BANNER_RATIOS.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
            </select>
          </label>
          <button
            type="button"
            onClick={openAdd}
            data-testid={`${testId}-add`}
            className="flex items-center gap-2 px-4 py-2 bg-slate-900 text-white rounded-xl text-[10px] font-black uppercase tracking-widest"
          >
            <Plus size={14} /> Add banners
          </button>
        </div>
      </div>

      {sorted.length === 0 ? (
        <div className="py-8 text-center text-slate-400 text-sm font-bold border-2 border-dashed border-slate-100 rounded-xl">
          No banners yet — click “Add banners” to upload one or many.
        </div>
      ) : (
        <div className={`grid ${gridCols(savedRatio, defaultRatio)} gap-3`} data-testid={`${testId}-grid`}>
          {sorted.map((b) => (
            <div key={idOf(b)} data-testid={`${testId}-item`} className="group relative">
              <div
                className="relative w-full overflow-hidden rounded-xl bg-slate-100 border border-slate-100"
                style={{ aspectRatio: ratioCss(shownRatio) }}
              >
                <img src={b.imageUrl} alt={b.title} className="w-full h-full object-cover" />
                {b.isActive === false && (
                  <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-md bg-slate-800/80 text-white text-[8px] font-black uppercase tracking-widest">Hidden</span>
                )}
                <button
                  type="button"
                  onClick={() => toggle(b)}
                  aria-label="Show or hide banner"
                  title={b.isActive !== false ? 'Live — click to hide' : 'Hidden — click to show'}
                  className={`absolute top-1.5 right-1.5 p-1 rounded-md ${b.isActive !== false ? 'bg-green-500 text-white' : 'bg-slate-400 text-white'}`}
                >
                  {b.isActive !== false ? <Eye size={12} /> : <EyeOff size={12} />}
                </button>
                <div className="absolute inset-x-0 bottom-0 flex gap-1 p-1.5 bg-gradient-to-t from-black/60 to-transparent opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
                  <button type="button" onClick={() => onEdit?.(b)} aria-label="Edit banner" className="flex-1 py-1 bg-white/95 rounded-md text-[9px] font-black uppercase flex items-center justify-center gap-1"><Edit2 size={10} /> Edit</button>
                  <button type="button" onClick={() => setDeleteTarget(b)} aria-label="Delete banner" className="px-2 bg-white/95 text-red-500 rounded-md"><Trash2 size={12} /></button>
                </div>
              </div>
              <p className="mt-1 text-[10px] font-bold text-slate-500 truncate" title={b.title}>{b.title}</p>
            </div>
          ))}
        </div>
      )}

      <Modal isOpen={open} onClose={() => !saving && setOpen(false)} title={`Add banners — ${title}`} size="xl">
        <div className="space-y-4" data-testid={`${testId}-modal`}>
          <div className="flex flex-wrap items-end gap-3">
            <label className="space-y-1">
              <span className={labelCls}>Shape of these banners</span>
              <select
                data-testid={`${testId}-modal-ratio`}
                value={modalRatio}
                onChange={(e) => setModalRatio(e.target.value)}
                className="block border rounded-xl px-3 py-2 text-sm font-black bg-white outline-none"
              >
                <option value="">{defaultRatio ? `Default (${defaultRatio})` : defaultLabel}</option>
                {BANNER_RATIOS.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
              </select>
            </label>
            {info && <p className="text-[11px] font-bold text-slate-500 pb-2">Best image size: {info.size}. All banners in this box use this shape.</p>}
            <label className="ml-auto flex items-center gap-2 px-4 py-2 bg-slate-100 rounded-xl cursor-pointer text-[10px] font-black uppercase tracking-widest">
              <ImagePlus size={14} /> Select many images
              <input type="file" accept="image/*" multiple data-testid={`${testId}-multi`} className="hidden" onChange={(e) => { addFiles(e.target.files); e.target.value = ''; }} />
            </label>
          </div>

          <div className="space-y-3 max-h-[52vh] overflow-y-auto pr-1">
            {rows.map((r, i) => (
              <div key={r.key} data-testid={`${testId}-row`} className="flex gap-3 items-start p-3 border border-slate-100 rounded-xl">
                <label
                  className={`relative flex-shrink-0 overflow-hidden rounded-lg bg-slate-100 border border-dashed border-slate-300 cursor-pointer flex items-center justify-center text-slate-400 ${isPortraitRatio(modalShape) ? 'w-20' : 'w-36'}`}
                  style={{ aspectRatio: ratioCss(modalShape) }}
                  aria-label={`Image ${i + 1}`}
                >
                  {r.imageUrl
                    ? <img src={r.imageUrl} alt="" className="absolute inset-0 w-full h-full object-cover" />
                    : r.uploading ? <Loader2 size={18} className="animate-spin" /> : <Upload size={18} />}
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadInto(r.key, f); e.target.value = ''; }} />
                </label>
                <div className="flex-1 min-w-0 space-y-2">
                  <input value={r.title} onChange={(e) => patchRow(r.key, { title: e.target.value })} placeholder="Name (only for you)" className={inputCls} />
                  <input value={r.linkUrl} onChange={(e) => patchRow(r.key, { linkUrl: e.target.value })} placeholder={linkPlaceholder} className={inputCls} />
                </div>
                <button type="button" onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))} aria-label="Remove this row" className="p-1.5 text-slate-400 hover:text-red-500"><X size={16} /></button>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <button type="button" onClick={() => setRows((rs) => [...rs, newRow()])} data-testid={`${testId}-another`} className="flex items-center gap-2 px-4 py-2.5 border-2 border-dashed border-slate-300 rounded-xl text-[10px] font-black uppercase tracking-widest text-slate-600 hover:border-slate-500">
              <Plus size={14} /> Add another
            </button>
            <button type="button" onClick={save} disabled={saving} data-testid={`${testId}-save`} className="px-6 py-3 bg-slate-900 text-white rounded-xl text-xs font-black uppercase flex items-center gap-2 disabled:opacity-60">
              {saving ? <Loader2 className="animate-spin" size={16} /> : <Save size={16} />}
              {saving ? 'Saving...' : `Save ${rows.filter((r) => r.imageUrl).length || ''} banner${rows.filter((r) => r.imageUrl).length === 1 ? '' : 's'}`}
            </button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog isOpen={Boolean(deleteTarget)} onClose={() => setDeleteTarget(null)} onConfirm={remove} type="delete" message="Delete this banner?" />
    </section>
  );
};

export default BannerGroup;
