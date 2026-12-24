import { useMemo, useState } from 'react';
import { Loader2, Upload, X, AlignLeft, AlignRight, Smile, Shapes, Image as ImageIcon, Ban, Sparkles } from 'lucide-react';
import toast from 'react-hot-toast';
import { uploadCmsImage } from '../../../shared/services/uploadService';
import { HEADING_EMOJI_PRESETS, HEADING_ICON_OPTIONS, getHeadingIcon } from '../../../shared/constants/headingIcons';
import HeadingWithMedia from '../../../shared/components/HeadingWithMedia';
import { normalizeHeadingMediaForForm, HEADING_MEDIA_EMPTY } from '../../../shared/utils/headingMedia';
import SearchActions from '../../../shared/components/SearchActions';

const BASE_MODES = [
  { id: 'none', label: 'None', Icon: Ban },
  { id: 'emoji', label: 'Emoji', Icon: Smile },
  { id: 'icon', label: 'Icon', Icon: Shapes },
  { id: 'image', label: 'Photo / PNG', Icon: ImageIcon },
];

const DEFAULT_MODE = { id: 'default', label: 'Default', Icon: Sparkles };

/**
 * Reusable admin picker for attaching an emoji, curated React icon, or small photo/PNG
 * to the left or right of an editable heading or sub-heading.
 */
const HeadingMediaPicker = ({
  label = 'Icon / Photo (optional)',
  value,
  onChange,
  previewText = 'Sample Heading',
  showDefault = false,
  defaultHint = 'Built-in icon',
  defaultFallbackLeft = null,
  defaultFallbackRight = null,
  compact = false,
  testIdPrefix = 'heading-media',
}) => {
  const [iconSearch, setIconSearch] = useState('');
  const [uploading, setUploading] = useState(false);

  const current = useMemo(
    () => normalizeHeadingMediaForForm(value, { defaultWhenNull: showDefault }),
    [value, showDefault]
  );

  const modes = showDefault ? [DEFAULT_MODE, ...BASE_MODES] : BASE_MODES;

  const filteredIcons = useMemo(() => {
    const q = iconSearch.trim().toLowerCase();
    if (!q) return HEADING_ICON_OPTIONS;
    return HEADING_ICON_OPTIONS.filter(
      (opt) => opt.label.toLowerCase().includes(q)
        || opt.key.toLowerCase().includes(q)
        || opt.keywords?.some((k) => k.includes(q))
    );
  }, [iconSearch]);

  const update = (patch) => {
    const next = { ...HEADING_MEDIA_EMPTY, ...current, ...patch };
    onChange(next.type === 'default' ? null : next);
  };

  const handleUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadCmsImage(file);
      update({ type: 'image', imageUrl: url });
    } catch (err) {
      toast.error(err?.message || 'Upload failed');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const hasAsset = current.type === 'emoji' || current.type === 'icon' || current.type === 'image';
  const previewMedia = current.type === 'default' ? null : current;

  return (
    <div
      className={`rounded-2xl border border-slate-200 bg-slate-50/60 ${compact ? 'p-3 space-y-2.5' : 'p-3.5 space-y-3'}`}
      data-testid={`${testIdPrefix}-picker`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">{label}</span>
        {hasAsset && (
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5" data-testid={`${testIdPrefix}-position`}>
            {[
              { id: 'left', label: 'Left', Icon: AlignLeft },
              { id: 'right', label: 'Right', Icon: AlignRight },
            ].map(({ id, label: posLabel, Icon }) => (
              <button
                key={id}
                type="button"
                data-testid={`${testIdPrefix}-pos-${id}`}
                onClick={() => update({ position: id })}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[10px] font-black uppercase tracking-wider transition-all ${
                  current.position === id ? 'bg-slate-900 text-white' : 'text-slate-500 hover:bg-slate-100'
                }`}
              >
                <Icon size={11} /> {posLabel}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Mode switch */}
      <div className="flex flex-wrap gap-1.5">
        {modes.map(({ id, label: mLabel, Icon }) => {
          const active = current.type === id;
          return (
            <button
              key={id}
              type="button"
              data-testid={`${testIdPrefix}-mode-${id}`}
              onClick={() => update({ type: id })}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-bold border transition-all ${
                active
                  ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                  : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
              }`}
            >
              <Icon size={12} /> {mLabel}
            </button>
          );
        })}
      </div>

      {current.type === 'default' && (
        <p className="text-[11px] font-semibold text-slate-500">
          Using default: <span className="text-slate-700">{defaultHint}</span>. Pick &quot;None&quot; to hide it, or choose Emoji / Icon / Photo.
        </p>
      )}

      {/* Emoji input + presets */}
      {current.type === 'emoji' && (
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <input
              type="text"
              maxLength={16}
              value={current.emoji}
              onChange={(e) => update({ emoji: e.target.value })}
              placeholder="Type or paste emoji e.g. 🛍️"
              data-testid={`${testIdPrefix}-emoji-input`}
              className="flex-1 bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm font-bold outline-none focus:border-slate-900"
            />
            {current.emoji && (
              <button
                type="button"
                aria-label="Clear emoji"
                onClick={() => update({ emoji: '' })}
                className="p-2 rounded-xl bg-white border border-slate-200 text-slate-400 hover:text-rose-500"
              >
                <X size={14} />
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-1">
            {HEADING_EMOJI_PRESETS.map((em) => (
              <button
                key={em}
                type="button"
                onClick={() => update({ emoji: em })}
                className={`w-8 h-8 rounded-lg border text-base flex items-center justify-center transition-all ${
                  current.emoji === em
                    ? 'bg-blue-50 border-blue-500 scale-105'
                    : 'bg-white border-slate-200 hover:border-slate-300'
                }`}
              >
                {em}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Icon search + grid */}
      {current.type === 'icon' && (
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-blue-600 flex-shrink-0">
              {(() => {
                const SelectedIcon = getHeadingIcon(current.iconKey);
                return SelectedIcon ? <SelectedIcon size={17} /> : <Shapes size={14} className="text-slate-300" />;
              })()}
            </div>
            <div className="relative flex-1 min-w-0">
              <input
                type="text"
                value={iconSearch}
                onChange={(e) => setIconSearch(e.target.value)}
                placeholder="Search icon e.g. sparkle, fire, diya, gift..."
                data-testid={`${testIdPrefix}-icon-search`}
                className="w-full bg-white border border-slate-200 rounded-xl pl-3 pr-16 py-2 text-xs font-semibold outline-none focus:border-slate-900"
              />
              <SearchActions value={iconSearch} onChange={setIconSearch} className="absolute right-1 top-1/2 -translate-y-1/2" />
            </div>
            {current.iconKey && (
              <button
                type="button"
                aria-label="Clear icon"
                onClick={() => update({ iconKey: '' })}
                className="p-2 rounded-xl bg-white border border-slate-200 text-slate-400 hover:text-rose-500"
              >
                <X size={14} />
              </button>
            )}
          </div>
          <div className="grid grid-cols-7 sm:grid-cols-9 gap-1.5 max-h-40 overflow-y-auto pr-1">
            {filteredIcons.length === 0 ? (
              <p className="col-span-full text-xs text-slate-400 text-center py-3">No icons matching &quot;{iconSearch}&quot;</p>
            ) : (
              filteredIcons.map(({ key, label: iLabel, Icon }) => {
                const active = current.iconKey === key;
                return (
                  <button
                    key={key}
                    type="button"
                    title={iLabel}
                    aria-label={iLabel}
                    data-testid={`${testIdPrefix}-icon-${key}`}
                    onClick={() => update({ iconKey: key })}
                    className={`aspect-square rounded-xl border flex items-center justify-center transition-all ${
                      active
                        ? 'bg-blue-600 border-blue-600 text-white shadow-sm'
                        : 'bg-white border-slate-200 text-slate-600 hover:border-blue-300 hover:text-blue-600'
                    }`}
                  >
                    <Icon size={16} />
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Photo / PNG URL + upload */}
      {current.type === 'image' && (
        <div className="space-y-2">
          <div className="flex gap-2">
            <input
              type="text"
              value={current.imageUrl}
              onChange={(e) => update({ imageUrl: e.target.value })}
              placeholder="PNG / Photo URL (or upload →)"
              data-testid={`${testIdPrefix}-image-input`}
              className="flex-1 bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold outline-none focus:border-slate-900"
            />
            <label className="inline-flex items-center gap-1.5 px-3 py-2 bg-white border border-slate-200 hover:border-slate-400 rounded-xl cursor-pointer text-xs font-bold text-slate-700 flex-shrink-0">
              {uploading ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
              <span>{uploading ? 'Uploading…' : 'Upload'}</span>
              <input type="file" accept="image/*" className="hidden" onChange={handleUpload} />
            </label>
            {current.imageUrl && (
              <button
                type="button"
                aria-label="Clear image"
                onClick={() => update({ imageUrl: '' })}
                className="p-2 rounded-xl bg-white border border-slate-200 text-slate-400 hover:text-rose-500"
              >
                <X size={14} />
              </button>
            )}
          </div>
          <p className="text-[10.5px] font-medium text-slate-400">
            Best: transparent PNG / WebP / small square icon (shown at ~20–24px beside the heading text).
          </p>
        </div>
      )}

      {/* Live Preview */}
      <div className="flex items-center gap-2 rounded-xl bg-white border border-dashed border-slate-200 px-3 py-2" data-testid={`${testIdPrefix}-preview`}>
        <span className="text-[9.5px] font-black uppercase tracking-widest text-slate-400 flex-shrink-0">Preview</span>
        <span className="text-[15px] font-black text-[#3F2A20] tracking-tight truncate">
          <HeadingWithMedia
            media={previewMedia}
            size="md"
            fallbackLeft={defaultFallbackLeft}
            fallbackRight={defaultFallbackRight}
          >
            {previewText || 'Sample Heading'}
          </HeadingWithMedia>
        </span>
      </div>
    </div>
  );
};

export default HeadingMediaPicker;
