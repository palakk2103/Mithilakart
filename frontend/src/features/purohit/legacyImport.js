import { ensureUploaded } from './imageFile';
import { PUROHIT_STORAGE_KEY } from './usePurohitStore';
import { SEED_RITUALS, SEED_PANDITS, SEED_SERVICES, DEFAULT_SETTINGS } from './purohitSeed';

/**
 * One-time move of the catalogue an admin built while it was still saved in their browser.
 * Reads that old browser copy, uploads any picture stored inline, and shapes the data for
 * POST /admin/purohit/import (which skips anything already imported, so running it twice is safe).
 */
const DONE_KEY = 'mk_purohit_import_done_v1';

const SETTING_KEYS = Object.keys(DEFAULT_SETTINGS).concat(['headingMedia', 'subheadingMedia', 'ritualsTitleMedia', 'panditsTitleMedia']);
const RITUAL_KEYS = ['id', 'name', 'image', 'artPalette', 'description', 'order', 'active', 'featured', 'posterTemplateImage'];
const PANDIT_KEYS = [
  'id', 'name', 'image', 'designation', 'institution', 'available', 'qualifications', 'experienceYears', 'specializations',
  'description', 'verified', 'active', 'languages', 'location', 'serviceAreas', 'onlineAvailable', 'workingDays', 'gallery', 'phone', 'isSample',
];
const SERVICE_KEYS = [
  'id', 'panditId', 'ritualId', 'price', 'mrp', 'duration', 'note', 'active', 'featured', 'showOnHome', 'homeOrder', 'badgeLine1',
  'badgeLine2', 'templateImage', 'inPerson', 'online', 'travelCharge', 'samagriPrice', 'isSample',
];
const pick = (o, keys) => Object.fromEntries(keys.filter((k) => o && o[k] !== undefined).map((k) => [k, o[k]]));

/** The old browser copy, or null when there is none worth importing. */
export function readLegacyCatalog() {
  try {
    const st = JSON.parse(localStorage.getItem(PUROHIT_STORAGE_KEY) || 'null')?.state;
    if (!st || (!st.rituals?.length && !st.pandits?.length)) return null;
    return { settings: st.settings || null, rituals: st.rituals || [], pandits: st.pandits || [], services: st.services || [] };
  } catch { return null; }
}

export const isLegacyImportDone = () => { try { return Boolean(localStorage.getItem(DONE_KEY)); } catch { return false; } };
export const markLegacyImportDone = () => { try { localStorage.setItem(DONE_KEY, String(Date.now())); } catch { /* ignore */ } };

/** The starter content (rituals, optionally the sample pandits) — same data new browsers used to start with. */
export const starterCatalog = ({ withPandits }) => ({
  rituals: SEED_RITUALS,
  pandits: withPandits ? SEED_PANDITS : [],
  services: withPandits ? SEED_SERVICES : [],
});

/** Uploads inline pictures and returns the import payload. `onProgress(done, total)` is optional. */
export async function buildImportPayload(catalog, onProgress) {
  const cache = new Map();
  const imgs = [];
  const up = async (value, label) => {
    if (typeof value !== 'string' || !value.startsWith('data:')) return value;
    if (!cache.has(value)) cache.set(value, ensureUploaded(value, label).then((u) => { imgs.push(u); onProgress?.(imgs.length, cache.size); return u; }));
    return cache.get(value);
  };
  const rituals = await Promise.all((catalog.rituals || []).map(async (r) => ({
    ...pick(r, RITUAL_KEYS), image: await up(r.image, 'ritual'), posterTemplateImage: await up(r.posterTemplateImage, 'template'),
  })));
  const pandits = [];
  for (const p of catalog.pandits || []) {
    pandits.push({
      ...pick(p, PANDIT_KEYS), image: await up(p.image, 'pandit'), gallery: await Promise.all((p.gallery || []).map((g) => up(g, 'gallery'))),
    });
  }
  const services = await Promise.all((catalog.services || []).map(async (s) => ({ ...pick(s, SERVICE_KEYS), templateImage: await up(s.templateImage, 'card') })));
  let settings;
  if (catalog.settings) {
    settings = pick(catalog.settings, SETTING_KEYS);
    settings.posterTemplateImage = await up(settings.posterTemplateImage, 'template');
  }
  return { ...(settings ? { settings } : {}), rituals, pandits, services };
}
