import { useEffect, useState } from 'react';
import { Loader2, Play, Save, Trash2, Upload } from 'lucide-react';
import toast from 'react-hot-toast';
import { flashScreensApi } from '../services/api';
import { uploadCmsImage } from '../../../shared/services/uploadService';
import { clearPublicCache } from '../../../shared/api/publicCache';
import { getImageUrl } from '../../../shared/utils/imageUtils';
import { BANNER_RATIOS, ratioValue } from '../../../shared/utils/bannerRatio';
import { flashRatio } from '../../../shared/utils/flashShape';
import { Group, NumberField, TextField, Toggle } from '../components/SettingsUi';

const SECTIONS = [
  { id: 'mithilakart', name: 'Mithilakart', note: 'This banner is also the one shown full screen when the app opens.' },
  { id: 'mithilak', name: 'Mithilak', note: 'Shown on the Mithilak page, above its main categories.' },
  { id: 'quick_shop', name: 'Quick Shop', note: 'Shown on the Quick Shop page, above its main categories.' },
  { id: 'groceries_fresh', name: 'Fresh & Groceries', note: 'Shown on the Fresh & Groceries page, above its main categories.' },
];
const DEFAULT_IMAGE = { imageUrl: '/flash/coming-soon.jpg', width: 1875, height: 701, shape: '' };
const MAX_VIDEO_MB = 45;

const imageSize = (file) => new Promise((resolve) => {
  const url = URL.createObjectURL(file);
  const img = new Image();
  const done = (size) => { URL.revokeObjectURL(url); resolve(size); };
  img.onload = () => done({ width: img.naturalWidth, height: img.naturalHeight });
  img.onerror = () => done({ width: 0, height: 0 });
  img.src = url;
});

const buttonCls = 'inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-[11px] font-black uppercase tracking-widest cursor-pointer';

const FlashScreens = () => {
  const [form, setForm] = useState(null);
  const [saved, setSaved] = useState('');
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState(''); // section id while its picture uploads
  const [videoProgress, setVideoProgress] = useState(null);

  const show = (data) => { setForm(data); setSaved(JSON.stringify(data)); };

  useEffect(() => {
    flashScreensApi.get().then(({ data, error }) => {
      if (data) show(data);
      else setLoadError(error || 'Could not load the flash screens');
    });
  }, []);

  const setIntro = (patch) => setForm((f) => ({ ...f, intro: { ...f.intro, ...patch } }));
  const setTab = (id, patch) => setForm((f) => ({ ...f, tabs: { ...f.tabs, [id]: { ...f.tabs[id], ...patch } } }));
  // A cleared box stays empty while typing; the server says so if it is saved like that.
  const asNumber = (v) => (v === '' ? '' : Math.floor(Number(v)));

  const pickImage = async (id, event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setBusy(id);
    try {
      const [url, size] = [await uploadCmsImage(file), await imageSize(file)];
      setTab(id, { imageUrl: url, ...size, enabled: true });
    } catch (err) {
      toast.error(err?.message || 'Image upload failed');
    } finally {
      setBusy('');
    }
  };

  const pickVideo = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!['video/mp4', 'video/webm'].includes(file.type)) { toast.error('Upload an MP4 or WebM video'); return; }
    if (file.size > MAX_VIDEO_MB * 1024 * 1024) { toast.error(`The video must be ${MAX_VIDEO_MB} MB or smaller`); return; }
    setVideoProgress(0);
    const { data, error } = await flashScreensApi.uploadVideo(file, setVideoProgress);
    setVideoProgress(null);
    if (error || !data?.url) { toast.error(error || 'Video upload failed'); return; }
    setIntro({ videoUrl: data.url });
    toast.success('Video uploaded. Press Save to make it live.');
  };

  const save = async () => {
    setSaving(true);
    const { data, error } = await flashScreensApi.update(form);
    setSaving(false);
    if (error) { toast.error(error); return; }
    clearPublicCache();
    show(data);
    toast.success('Flash screens saved');
  };

  if (loadError) return <p className="text-sm font-bold text-red-600" data-testid="flash-load-error">{loadError}</p>;
  if (!form) return <div className="flex justify-center py-20 text-slate-400"><Loader2 className="animate-spin" /></div>;

  const dirty = JSON.stringify(form) !== saved;
  const { intro } = form;

  return (
    <div className="space-y-6 pb-24" data-testid="flash-screens">
      <div>
        <h1 className="text-2xl font-black text-slate-900 uppercase tracking-tight">Flash Screens</h1>
        <p className="text-xs text-slate-500 mt-1">What plays when the app opens, and the banner under the header of each section.</p>
      </div>

      <Group title="When the app opens" description="First the Mithilakart banner, then your video, then the banner moves up under the header.">
        <div className="space-y-4" data-testid="flash-intro-settings">
          <Toggle label="Show the opening screen" hint="Turn off to open the app straight away." checked={intro.enabled} onChange={(v) => setIntro({ enabled: v })} />
          <div className="grid gap-4 md:grid-cols-3">
            <NumberField label="Banner stays for (1 to 10 seconds)" suffix="sec" value={intro.bannerSeconds} onChange={(v) => setIntro({ bannerSeconds: asNumber(v) })} />
            <NumberField label="Video close button after (0 to 180)" suffix="sec" value={intro.skipAfterSeconds} onChange={(v) => setIntro({ skipAfterSeconds: asNumber(v) })} />
            <div className="space-y-2">
              <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-widest block" htmlFor="flash-repeat">How often</label>
              <select id="flash-repeat" value={intro.repeat} onChange={(e) => setIntro({ repeat: e.target.value })} className="w-full bg-slate-50 border border-slate-100 rounded-xl py-4 px-4 text-sm font-bold outline-none">
                <option value="launch">Every time the app is opened</option>
                <option value="daily">Once a day</option>
              </select>
            </div>
          </div>

          <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 space-y-3">
            <p className="text-[11px] font-black text-slate-900 uppercase tracking-tight">Promotion video</p>
            <p className="text-[11px] text-slate-500">MP4 (recommended) or WebM, up to {MAX_VIDEO_MB} MB. A shorter video closes by itself when it ends. Without a video only the banner is shown.</p>
            {intro.videoUrl && <video src={getImageUrl(intro.videoUrl)} controls preload="metadata" data-testid="flash-video-preview" className="w-full max-w-[320px] max-h-[360px] rounded-xl bg-black" />}
            <div className="flex flex-wrap items-center gap-2">
              <label className={`${buttonCls} bg-slate-900 text-white ${videoProgress !== null ? 'opacity-60 pointer-events-none' : ''}`}>
                {videoProgress !== null ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
                {videoProgress !== null ? `Uploading ${videoProgress}%` : intro.videoUrl ? 'Replace video' : 'Upload video'}
                <input type="file" accept="video/mp4,video/webm" className="hidden" data-testid="flash-video-input" onChange={pickVideo} />
              </label>
              {intro.videoUrl && (
                <button type="button" onClick={() => setIntro({ videoUrl: '' })} data-testid="flash-video-remove" className={`${buttonCls} bg-red-50 text-red-600`}>
                  <Trash2 size={14} /> Remove video
                </button>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => window.open('/home?intro=preview', '_blank', 'noopener')}
            disabled={dirty || !intro.enabled}
            data-testid="flash-preview"
            className={`${buttonCls} bg-blue-600 text-white disabled:opacity-40 disabled:cursor-not-allowed`}
          >
            <Play size={14} /> {dirty ? 'Save first to preview' : 'Preview opening screen'}
          </button>
        </div>
      </Group>

      <div className="grid gap-6 xl:grid-cols-2">
        {SECTIONS.map((section) => {
          const banner = form.tabs[section.id];
          const shape = BANNER_RATIOS.find((r) => r.id === banner.shape);
          const ratio = flashRatio(banner);
          const own = banner.width && banner.height ? banner.width / banner.height : null;
          const cut = Boolean(banner.imageUrl && shape && own && Math.abs(own / ratioValue(shape.id) - 1) > 0.1);
          return (
            <Group key={section.id} title={`${section.name} banner`} description={section.note}>
              <div className="space-y-4" data-testid={`flash-tab-${section.id}`}>
                <Toggle label={`Show on ${section.name}`} checked={banner.enabled} onChange={(v) => setTab(section.id, { enabled: v })} />
                <div className="space-y-2">
                  <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-widest block" htmlFor={`flash-shape-${section.id}`}>{section.name} banner shape</label>
                  <select id={`flash-shape-${section.id}`} data-testid={`flash-shape-${section.id}`} value={banner.shape || ''} onChange={(e) => setTab(section.id, { shape: e.target.value })} className="w-full bg-slate-50 border border-slate-100 rounded-xl py-4 px-4 text-sm font-bold outline-none">
                    <option value="">Picture’s own shape</option>
                    {BANNER_RATIOS.map((r) => <option key={r.id} value={r.id}>{r.label} ({r.size})</option>)}
                  </select>
                </div>
                {banner.imageUrl
                  ? (
                    <div className="rounded-xl bg-slate-50 border border-slate-100 p-2">
                      <img
                        src={getImageUrl(banner.imageUrl)}
                        alt={`${section.name} banner`}
                        className={`block mx-auto rounded-lg ${ratio ? 'object-cover' : 'max-w-full max-h-[260px] object-contain'}`}
                        style={ratio ? { width: `min(100%, ${Math.round(260 * ratio)}px)`, aspectRatio: String(ratio) } : undefined}
                      />
                    </div>
                  )
                  : <p className="text-center text-sm font-bold text-slate-400 py-8 rounded-xl bg-slate-50 border border-dashed border-slate-200">No picture</p>}
                <div className="flex flex-wrap gap-2">
                  <label className={`${buttonCls} bg-slate-900 text-white ${busy === section.id ? 'opacity-60 pointer-events-none' : ''}`}>
                    {busy === section.id ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
                    {banner.imageUrl ? 'Replace picture' : 'Upload picture'}
                    <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" data-testid={`flash-image-input-${section.id}`} onChange={(e) => pickImage(section.id, e)} />
                  </label>
                  {banner.imageUrl && (
                    <button type="button" onClick={() => setTab(section.id, { imageUrl: '', width: 0, height: 0 })} className={`${buttonCls} bg-red-50 text-red-600`}>
                      <Trash2 size={14} /> Remove
                    </button>
                  )}
                  {banner.imageUrl !== DEFAULT_IMAGE.imageUrl && (
                    <button type="button" onClick={() => setTab(section.id, DEFAULT_IMAGE)} className={`${buttonCls} bg-slate-100 text-slate-600`}>Use “Coming Soon” picture</button>
                  )}
                </div>
                <p className={`text-[11px] font-semibold ${cut ? 'text-amber-600' : 'text-slate-400'}`} data-testid={`flash-shape-hint-${section.id}`}>
                  {cut
                    ? `This picture is a different shape, so its edges are cut as shown. Upload a ${shape.size} picture to fit it fully.`
                    : shape ? `Upload a ${shape.size} picture for this shape.` : 'The whole picture is shown, in its own shape.'}
                </p>
                <TextField label={`${section.name} heading (optional)`} value={banner.heading} maxLength={40} placeholder="e.g. Coming Soon" onChange={(v) => setTab(section.id, { heading: v })} hint="Written above the banner." />
                <TextField label={`${section.name} link when tapped (optional)`} value={banner.linkUrl} placeholder="/deals or https://..." onChange={(v) => setTab(section.id, { linkUrl: v.trim() })} />
              </div>
            </Group>
          );
        })}
      </div>

      <div className="fixed bottom-4 right-4 z-30">
        <button type="button" onClick={save} disabled={saving || !dirty || videoProgress !== null || Boolean(busy)} data-testid="flash-save" className={`${buttonCls} bg-green-700 text-white shadow-xl px-7 py-3.5 disabled:opacity-40 disabled:cursor-not-allowed`}>
          {saving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
          {dirty ? 'Save changes' : 'Saved'}
        </button>
      </div>
    </div>
  );
};

export default FlashScreens;
