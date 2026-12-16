import { create } from 'zustand';
import toast from 'react-hot-toast';
import { DEFAULT_SETTINGS } from './purohitSeed';
import { purohitApi } from './purohitApi';

/**
 * Purohit & Ritual Services catalogue — SERVER BACKED.
 *
 * The shared copy lives in the database (rituals, pandits, services = pandit × ritual card, section
 * settings). Customers load the live part (`loadPublic`); the admin page loads everything (`loadAdmin`)
 * and every admin action below sends the change to the server and then shows the catalogue the server
 * returns. Components read it through the selectors in ./selectors.js.
 *
 * Model
 *  - ritual   : a puja category (Satyanarayan, Vivah…), optionally linked to a storefront category
 *  - pandit   : one record per person, never duplicated per ritual
 *  - service  : a listing = pandit × ritual with its own price
 */

/** Where the catalogue used to be saved (the admin's browser). Only read now, to offer the one-time import. */
export const PUROHIT_STORAGE_KEY = 'mk_purohit_catalog_v1';

const STALE_MS = 60 * 1000;

const sortByOrder = (list, key) => [...list].sort((a, b) => (a[key] ?? 0) - (b[key] ?? 0));
const errMsg = (e) => e?.message || 'Something went wrong';
const wrap = (catalog) => ({
  settings: { ...DEFAULT_SETTINGS, ...(catalog?.settings || {}) },
  rituals: Array.isArray(catalog?.rituals) ? catalog.rituals : [],
  pandits: Array.isArray(catalog?.pandits) ? catalog.pandits : [],
  services: Array.isArray(catalog?.services) ? catalog.services : [],
});

let seq = 0; // the newest request wins, so a slow response can't overwrite a fresher one

const usePurohitStore = create((set, get) => {
  const apply = (catalog, source) => set({ ...wrap(catalog), source, status: 'ready', error: null, loadedAt: Date.now() });

  const load = async (fetcher, source) => {
    const mine = (seq += 1);
    set((st) => ({ status: st.status === 'ready' ? 'ready' : 'loading' }));
    try {
      const catalog = await fetcher();
      if (mine === seq) apply(catalog, source);
    } catch (e) {
      if (mine === seq) set((st) => ({ status: st.status === 'ready' ? 'ready' : 'error', error: errMsg(e) }));
    }
  };

  // Run an admin write; on success show the catalogue the server sends back. Failures toast and return `fallback`.
  const mutate = async (call, fallback = null) => {
    try {
      const res = await call();
      seq += 1;
      if (res?.catalog) apply(res.catalog, 'admin'); else if (res?.rituals) apply(res, 'admin');
      return res;
    } catch (e) {
      toast.error(errMsg(e));
      return fallback;
    }
  };

  // Show a change right away, undo it (by reloading) if the server refuses.
  const optimistic = async (patcher, call) => {
    const before = { rituals: get().rituals, pandits: get().pandits, services: get().services, settings: get().settings };
    set(patcher(get()));
    const res = await mutate(call, null);
    if (res === null) set(before);
    return res;
  };

  return {
    settings: { ...DEFAULT_SETTINGS },
    rituals: [],
    pandits: [],
    services: [],
    status: 'idle', // idle | loading | ready | error
    source: null, // 'public' | 'admin' — which view of the catalogue is held
    loadedAt: 0,
    error: null,

    /* ---------- loading ---------- */
    loadPublic: ({ force = false } = {}) => {
      const st = get();
      if (!force) {
        if (st.status === 'loading') return Promise.resolve();
        if (st.status === 'ready' && (st.source === 'admin' || Date.now() - st.loadedAt < STALE_MS)) return Promise.resolve(); // the admin's full copy is kept as is
      }
      return load(purohitApi.publicCatalog, 'public');
    },
    loadAdmin: () => load(purohitApi.adminCatalog, 'admin'),
    /** Forget what is held (the admin page does this on leaving, so shoppers' screens reload the live catalogue). */
    reset: () => { seq += 1; set({ settings: { ...DEFAULT_SETTINGS }, rituals: [], pandits: [], services: [], status: 'idle', source: null, loadedAt: 0, error: null }); },

    /* ---------- Section settings ---------- */
    updateSettings: (patch) => optimistic((st) => ({ settings: { ...st.settings, ...patch } }), () => purohitApi.updateSettings(patch)),

    /* ---------- Rituals ---------- */
    /** Create or update. A given `order` (1-based) moves the ritual to that position. Returns the id (null on failure). */
    saveRitual: async (ritual) => {
      const { id, ...body } = ritual;
      const res = await mutate(() => (id ? purohitApi.updateRitual(id, body) : purohitApi.createRitual(body)));
      return res ? res.id : null;
    },
    deleteRitual: (id) => mutate(() => purohitApi.deleteRitual(id)),
    moveRitual: async (id, dir) => {
      const list = sortByOrder(get().rituals, 'order');
      const i = list.findIndex((x) => x.id === id);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= list.length) return null;
      return get().saveRitual({ id, order: j + 1 });
    },

    /* ---------- Pandits ---------- */
    /**
     * Save a pandit and (optionally) their ritual assignments in one go.
     * `assignments`: [{ ritualId, price, mrp, duration }] — rituals not listed lose their
     * listing for this pandit. Returns the id (null on failure).
     */
    savePandit: async (pandit, assignments) => {
      const { id, isSample, ...body } = pandit; // eslint-disable-line no-unused-vars
      const payload = Array.isArray(assignments) ? { ...body, assignments } : body;
      const res = await mutate(() => (id ? purohitApi.savePandit(id, payload) : purohitApi.createPandit(payload)));
      return res ? res.id : null;
    },
    deletePandit: (id) => mutate(() => purohitApi.deletePandit(id)),
    updatePandit: (id, patch) => optimistic((st) => ({ pandits: st.pandits.map((x) => (x.id === id ? { ...x, ...patch } : x)) }), () => purohitApi.patchPandit(id, patch)),

    /* ---------- Services (pandit × ritual listings) ---------- */
    /** Create or update a pandit card. Returns { ok: true, id } or { ok: false, reason }. */
    saveService: async (card) => {
      const { id, ...body } = card;
      try {
        const res = await (id ? purohitApi.updateService(id, body) : purohitApi.createService(body));
        seq += 1;
        apply(res.catalog, 'admin');
        return { ok: true, id: res.id };
      } catch (e) {
        const duplicate = e?.status === 409 || /already has a card/i.test(errMsg(e));
        if (!duplicate) toast.error(errMsg(e));
        return { ok: false, reason: duplicate ? 'duplicate' : 'error' };
      }
    },
    updateService: (id, patch) => optimistic(
      (st) => ({ services: st.services.map((x) => (x.id === id ? { ...x, ...patch } : x)) }),
      () => purohitApi.updateService(id, patch).then((r) => r.catalog || r),
    ),
    deleteService: (id) => mutate(() => purohitApi.deleteService(id)),
    moveHomeService: async (id, dir) => {
      const row = sortByOrder(get().services.filter((x) => x.showOnHome), 'homeOrder');
      const i = row.findIndex((x) => x.id === id);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= row.length) return null;
      [row[i], row[j]] = [row[j], row[i]];
      return mutate(() => purohitApi.reorderHome(row.map((x) => x.id)));
    },

    /* ---------- Data utilities ---------- */
    removeSampleData: () => mutate(() => purohitApi.removeSamples()),
    importLegacy: (payload) => mutate(() => purohitApi.importLegacy(payload)),
  };
});

export default usePurohitStore;
