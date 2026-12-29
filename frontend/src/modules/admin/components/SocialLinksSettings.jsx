import { Trash2 } from 'lucide-react';
import { Group, TextField } from './SettingsUi';
import { MAX_SOCIAL_LINKS, SOCIAL_NAME_MAX, SOCIAL_PLATFORM_NAMES } from '../../../shared/config/socialPlatforms';

/**
 * Settings > Social Links: add, remove and switch on or off the social icons customers see.
 * `links` is null until the settings have loaded. WhatsApp uses the support number, not an address.
 */
const SocialLinksSettings = ({ links, onChange, whatsapp, onWhatsapp }) => {
  const rows = links || [];
  const change = (index, patch) => onChange(rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  const used = new Set(rows.map((row) => row.platform));
  const addable = Object.entries(SOCIAL_PLATFORM_NAMES).filter(([id]) => id === 'other' || !used.has(id));

  return (
    <Group title="Social links" description="Add the pages customers can follow. Switch one off to hide it for now, or remove it. An icon with no address stays hidden.">
      <ul className="space-y-3">
        {rows.map((row, i) => {
          const name = SOCIAL_PLATFORM_NAMES[row.platform];
          const title = row.platform === 'other' ? row.label || name : name;
          return (
            <li key={`${row.platform}-${i}`} data-testid={`social-row-${row.platform}`} className="rounded-2xl border border-slate-200 p-3 sm:p-4 space-y-3">
              <div className="flex items-center gap-3">
                <p className="flex-1 min-w-0 truncate text-[12px] font-black uppercase tracking-tight text-slate-900">{title}</p>
                <span className={`text-[11px] font-bold ${row.enabled ? 'text-green-700' : 'text-slate-400'}`}>{row.enabled ? 'On' : 'Off'}</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={row.enabled}
                  aria-label={`Show ${title}`}
                  data-testid={`social-${row.platform}-toggle`}
                  onClick={() => change(i, { enabled: !row.enabled })}
                  className={`w-12 h-6 flex-shrink-0 rounded-full relative transition-all ${row.enabled ? 'bg-blue-600' : 'bg-slate-300'}`}
                >
                  <span className={`absolute top-1 w-4 h-4 bg-white rounded-full shadow-sm transition-all ${row.enabled ? 'right-1' : 'left-1'}`} />
                </button>
                <button
                  type="button"
                  aria-label={`Remove ${title}`}
                  data-testid={`social-${row.platform}-remove`}
                  onClick={() => onChange(rows.filter((_, j) => j !== i))}
                  className="p-2 -m-1 rounded-lg text-red-500 hover:bg-red-50"
                >
                  <Trash2 size={16} />
                </button>
              </div>
              {row.platform === 'other' && (
                <TextField label="Platform name" maxLength={SOCIAL_NAME_MAX} placeholder="e.g. ShareChat" data-testid="social-other-name" value={row.label || ''} onChange={(v) => change(i, { label: v })} />
              )}
              {row.platform === 'whatsapp' ? (
                <TextField
                  label="WhatsApp number"
                  type="tel"
                  inputMode="tel"
                  placeholder="e.g. 919876500000"
                  data-testid="social-whatsapp-input"
                  hint="With the country code (91 for India). This is the same Support WhatsApp Number as in Platform Info."
                  value={whatsapp ?? ''}
                  onChange={onWhatsapp}
                />
              ) : (
                <TextField label={`${title} address`} type="url" inputMode="url" placeholder="https://" data-testid={`social-${row.platform}-input`} value={row.url || ''} onChange={(v) => change(i, { url: v })} />
              )}
            </li>
          );
        })}
      </ul>
      {links && rows.length === 0 && <p className="text-sm text-slate-500">No social icons are shown. Add one below.</p>}
      {links && rows.length < MAX_SOCIAL_LINKS && (
        <select
          aria-label="Add a platform"
          data-testid="social-add"
          value=""
          onChange={(e) => e.target.value && onChange([...rows, { platform: e.target.value, url: '', enabled: true, ...(e.target.value === 'other' ? { label: '' } : {}) }])}
          className="mt-4 w-full bg-blue-50 text-blue-700 border border-blue-200 rounded-xl py-3 px-4 text-sm font-bold outline-none cursor-pointer"
        >
          <option value="">+ Add a platform</option>
          {addable.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
        </select>
      )}
    </Group>
  );
};

export default SocialLinksSettings;
