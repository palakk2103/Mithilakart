const mongoose = require('mongoose');
const { BaseService } = require('../../core/BaseService');
const { AppError } = require('../../utils/AppError');
const PurohitSetting = require('../../models/PurohitSetting');
const PurohitRitual = require('../../models/PurohitRitual');
const Pandit = require('../../models/Pandit');
const PurohitService = require('../../models/PurohitService');
const Category = require('../../models/Category');
const { normalizeHeadingMedia } = require('../../constants/headingMedia');

const SETTING_KEYS = [
  'sectionVisible', 'headingMedia', 'subheadingMedia', 'ritualsTitleMedia', 'panditsTitleMedia', 'heading', 'subheading', 'ritualsTitle', 'panditsTitle', 'maxHomeRituals', 'maxHomeServices',
  'posterVerifiedText', 'posterAvailableText', 'posterUnavailableText', 'posterQualificationsTitle', 'posterFooterText',
  'posterPriceLabel', 'posterTemplateImage', 'timeSlots', 'minLeadDays', 'maxAdvanceDays', 'slotHoldMinutes',
];
const MEDIA_KEYS = ['headingMedia', 'subheadingMedia', 'ritualsTitleMedia', 'panditsTitleMedia'];
const RITUAL_KEYS = ['name', 'image', 'artPalette', 'description', 'active', 'featured', 'posterTemplateImage', 'categoryId'];
const PANDIT_KEYS = [
  'name', 'image', 'designation', 'institution', 'available', 'qualifications', 'experienceYears', 'specializations',
  'description', 'verified', 'active', 'languages', 'location', 'serviceAreas', 'onlineAvailable', 'workingDays', 'gallery', 'phone',
];
const SERVICE_KEYS = [
  'price', 'mrp', 'duration', 'note', 'active', 'featured', 'showOnHome', 'badgeLine1', 'badgeLine2', 'templateImage',
  'inPerson', 'online', 'travelCharge', 'samagriPrice',
];

const pick = (obj, keys) => Object.fromEntries(keys.filter((k) => obj && obj[k] !== undefined).map((k) => [k, obj[k]]));
const sid = (v) => (v ? String(v) : null);
const isId = (v) => mongoose.Types.ObjectId.isValid(String(v || '')) && String(v).length === 24;
const num = (v, fb = 0) => { const n = Number(v); return Number.isFinite(n) ? n : fb; };
const optAmount = (v) => (v === '' || v === null || v === undefined ? null : Math.max(0, num(v)));

const serializeSettings = (doc) => {
  const o = doc ? (doc.toObject ? doc.toObject() : doc) : {};
  const defaults = new PurohitSetting({}).toObject();
  const out = Object.fromEntries(SETTING_KEYS.map((k) => [k, o[k] !== undefined ? o[k] : defaults[k]]));
  MEDIA_KEYS.forEach((k) => { out[k] = normalizeHeadingMedia(out[k]); });
  return out;
};
const serializeRitual = (r) => ({
  id: String(r._id), name: r.name, image: r.image || '', artPalette: r.artPalette || 0, description: r.description || '',
  order: r.order || 0, active: r.active !== false, featured: Boolean(r.featured), posterTemplateImage: r.posterTemplateImage || '',
  categoryId: sid(r.categoryId),
});
const serializePandit = (p, { withPhone = false } = {}) => ({
  id: String(p._id), name: p.name, image: p.image || '', designation: p.designation || '', institution: p.institution || '',
  available: p.available !== false, qualifications: p.qualifications || '', experienceYears: p.experienceYears || 0,
  specializations: p.specializations || [], description: p.description || '', verified: Boolean(p.verified), active: p.active !== false,
  languages: p.languages || [], location: p.location || '', serviceAreas: p.serviceAreas || [], onlineAvailable: Boolean(p.onlineAvailable),
  workingDays: p.workingDays || [], gallery: p.gallery || [], isSample: Boolean(p.isSample),
  ...(withPhone ? { phone: p.phone || '' } : {}),
});
const serializeService = (s) => ({
  id: String(s._id), panditId: String(s.panditId), ritualId: String(s.ritualId), price: s.price, mrp: s.mrp ?? null,
  duration: s.duration || '', note: s.note || '', active: s.active !== false, featured: Boolean(s.featured),
  showOnHome: Boolean(s.showOnHome), homeOrder: s.homeOrder || 0, badgeLine1: s.badgeLine1 || '', badgeLine2: s.badgeLine2 || '',
  templateImage: s.templateImage || '', inPerson: s.inPerson !== false, online: Boolean(s.online),
  travelCharge: s.travelCharge ?? null, samagriPrice: s.samagriPrice ?? null, isSample: Boolean(s.isSample),
});

/**
 * The Purohit & Ritual Services catalogue (rituals, pandits, their priced services, section settings).
 * It used to live in each admin's browser; this is the single shared copy every device reads.
 */
class PurohitCatalogService extends BaseService {
  // ── reading ────────────────────────────────────────────────────────────────

  async getSettings() {
    return serializeSettings(await PurohitSetting.findOne({ key: 'default' }).lean());
  }

  /** What customers see: live rituals / pandits / services only, and no purohit phone numbers. */
  async getPublicCatalog() {
    const [settings, rituals, pandits, services] = await Promise.all([
      this.getSettings(),
      PurohitRitual.find({ active: true }).sort({ order: 1 }).lean(),
      Pandit.find({ active: true }).lean(),
      PurohitService.find({ active: true }).lean(),
    ]);
    const ritualIds = new Set(rituals.map((r) => String(r._id)));
    const panditIds = new Set(pandits.map((p) => String(p._id)));
    return {
      settings,
      rituals: rituals.map(serializeRitual),
      pandits: pandits.map((p) => serializePandit(p)),
      services: services
        .filter((s) => ritualIds.has(String(s.ritualId)) && panditIds.has(String(s.panditId)))
        .map(serializeService),
    };
  }

  async getAdminCatalog() {
    const [settings, rituals, pandits, services] = await Promise.all([
      this.getSettings(),
      PurohitRitual.find({}).sort({ order: 1 }).lean(),
      Pandit.find({}).sort({ createdAt: 1 }).lean(),
      PurohitService.find({}).sort({ createdAt: 1 }).lean(),
    ]);
    return {
      settings,
      rituals: rituals.map(serializeRitual),
      pandits: pandits.map((p) => serializePandit(p, { withPhone: true })),
      services: services.map(serializeService),
    };
  }

  // ── settings ───────────────────────────────────────────────────────────────

  async updateSettings(patch) {
    const data = pick(patch, SETTING_KEYS);
    MEDIA_KEYS.forEach((k) => { if (k in data) data[k] = normalizeHeadingMedia(data[k]); });
    await PurohitSetting.findOneAndUpdate({ key: 'default' }, { $set: data, $setOnInsert: { key: 'default' } }, { upsert: true, new: true, runValidators: true });
    return this.getAdminCatalog();
  }

  // ── rituals ────────────────────────────────────────────────────────────────

  async _assertCategory(categoryId) {
    if (!categoryId) return;
    if (!await Category.exists({ _id: categoryId, deletedAt: null })) throw AppError.validation('The selected category does not exist', [{ field: 'categoryId' }]);
  }

  async _renumberRituals(list) {
    if (!list.length) return;
    await PurohitRitual.bulkWrite(list.map((r, i) => ({ updateOne: { filter: { _id: r._id }, update: { $set: { order: i + 1 } } } })));
  }

  /** Create (id missing) or update a ritual. `order` (1-based) moves it to that position. */
  async saveRitual(id, body) {
    const data = pick(body, RITUAL_KEYS);
    if (data.categoryId === '') data.categoryId = null;
    await this._assertCategory(data.categoryId);
    const all = await PurohitRitual.find({}).sort({ order: 1 }).lean();
    let record;
    if (id) {
      record = await PurohitRitual.findByIdAndUpdate(id, { $set: data }, { new: true, runValidators: true });
      if (!record) throw AppError.notFound('Ritual not found');
    } else {
      record = await PurohitRitual.create({ artPalette: all.length, ...data });
    }
    const hasOrder = body.order !== undefined && body.order !== null && body.order !== '';
    if (hasOrder || !id) {
      const others = all.filter((r) => String(r._id) !== String(record._id));
      const idx = hasOrder ? Math.min(Math.max(num(body.order) - 1, 0), others.length) : others.length;
      others.splice(idx, 0, record);
      await this._renumberRituals(others);
    }
    return { id: String(record._id), catalog: await this.getAdminCatalog() };
  }

  async deleteRitual(id) {
    const ritual = await PurohitRitual.findByIdAndDelete(id);
    if (!ritual) throw AppError.notFound('Ritual not found');
    await PurohitService.deleteMany({ ritualId: id });
    await this._renumberRituals(await PurohitRitual.find({}).sort({ order: 1 }).lean());
    return this.getAdminCatalog();
  }

  // ── pandits ────────────────────────────────────────────────────────────────

  _cleanPandit(data) {
    const out = { ...data };
    if ('experienceYears' in out) out.experienceYears = Math.max(0, num(out.experienceYears));
    if ('specializations' in out) out.specializations = (out.specializations || []).map((x) => String(x).trim()).filter(Boolean);
    return out;
  }

  _cleanService(data) {
    const out = { ...data };
    if ('price' in out) out.price = Math.max(0, num(out.price));
    ['mrp', 'travelCharge', 'samagriPrice'].forEach((k) => { if (k in out) out[k] = optAmount(out[k]); });
    return out;
  }

  /**
   * Save a pandit and (when `assignments` is given) their rituals in one go.
   * assignments: [{ ritualId, price, mrp, duration }] — rituals not listed lose their card for this pandit.
   */
  async savePandit(id, body) {
    const { assignments, ...rest } = body;
    const data = this._cleanPandit(pick(rest, PANDIT_KEYS));
    let record;
    if (id) {
      record = await Pandit.findByIdAndUpdate(id, { $set: { ...data, isSample: false } }, { new: true, runValidators: true });
      if (!record) throw AppError.notFound('Pandit not found');
    } else {
      record = await Pandit.create({ ...data, isSample: false });
    }
    if (Array.isArray(assignments)) {
      const wanted = new Map(assignments.map((a) => [String(a.ritualId), a]));
      const existing = await PurohitService.find({ panditId: record._id });
      const drop = existing.filter((s) => !wanted.has(String(s.ritualId))).map((s) => s._id);
      if (drop.length) await PurohitService.deleteMany({ _id: { $in: drop } });
      for (const a of assignments) {
        if (!isId(a.ritualId) || !await PurohitRitual.exists({ _id: a.ritualId })) throw AppError.validation('One of the selected rituals no longer exists');
        const cur = existing.find((s) => String(s.ritualId) === String(a.ritualId));
        const fields = this._cleanService({ price: a.price, mrp: a.mrp, ...(a.duration !== undefined ? { duration: a.duration } : {}) });
        if (cur) {
          await PurohitService.updateOne({ _id: cur._id }, { $set: { ...fields, isSample: false } });
        } else {
          await PurohitService.create({ panditId: record._id, ritualId: a.ritualId, ...fields, isSample: false });
        }
      }
    }
    return { id: String(record._id), catalog: await this.getAdminCatalog() };
  }

  async updatePandit(id, patch) {
    const data = this._cleanPandit(pick(patch, PANDIT_KEYS));
    const record = await Pandit.findByIdAndUpdate(id, { $set: data }, { new: true, runValidators: true });
    if (!record) throw AppError.notFound('Pandit not found');
    return this.getAdminCatalog();
  }

  async deletePandit(id) {
    const record = await Pandit.findByIdAndDelete(id);
    if (!record) throw AppError.notFound('Pandit not found');
    await PurohitService.deleteMany({ panditId: id });
    return this.getAdminCatalog();
  }

  // ── services (pandit cards) ────────────────────────────────────────────────

  async _nextHomeOrder(exceptId = null) {
    const rows = await PurohitService.find({ showOnHome: true, ...(exceptId ? { _id: { $ne: exceptId } } : {}) }, { homeOrder: 1 }).lean();
    return rows.reduce((m, x) => Math.max(m, x.homeOrder || 0), 0) + 1;
  }

  async saveService(id, body) {
    const data = this._cleanService(pick(body, SERVICE_KEYS));
    if (id) {
      const prev = await PurohitService.findById(id);
      if (!prev) throw AppError.notFound('Card not found');
      if (body.panditId || body.ritualId) await this._assertPair(body.panditId || prev.panditId, body.ritualId || prev.ritualId, id);
      const next = { ...data, ...(body.price !== undefined ? { isSample: false } : {}), ...(body.panditId ? { panditId: body.panditId } : {}), ...(body.ritualId ? { ritualId: body.ritualId } : {}) };
      if (data.showOnHome && !prev.showOnHome) next.homeOrder = await this._nextHomeOrder(id);
      await PurohitService.updateOne({ _id: id }, { $set: next }, { runValidators: true });
      return { id: String(id), catalog: await this.getAdminCatalog() };
    }
    await this._assertPair(body.panditId, body.ritualId, null);
    const created = await PurohitService.create({
      ...data, panditId: body.panditId, ritualId: body.ritualId, isSample: false,
      homeOrder: data.showOnHome ? await this._nextHomeOrder() : 0,
    });
    return { id: String(created._id), catalog: await this.getAdminCatalog() };
  }

  async _assertPair(panditId, ritualId, exceptId) {
    if (!isId(panditId) || !await Pandit.exists({ _id: panditId })) throw AppError.validation('Choose a pandit', [{ field: 'panditId' }]);
    if (!isId(ritualId) || !await PurohitRitual.exists({ _id: ritualId })) throw AppError.validation('Choose a puja category', [{ field: 'ritualId' }]);
    const clash = await PurohitService.exists({ panditId, ritualId, ...(exceptId ? { _id: { $ne: exceptId } } : {}) });
    if (clash) throw AppError.conflict('This pandit already has a card for that puja category', [{ code: 'DUPLICATE_SERVICE' }]);
  }

  async updateService(id, patch) {
    return this.saveService(id, patch).then((r) => r.catalog);
  }

  async deleteService(id) {
    const r = await PurohitService.findByIdAndDelete(id);
    if (!r) throw AppError.notFound('Card not found');
    return this.getAdminCatalog();
  }

  /** `ids` = the homepage cards in their new order. */
  async reorderHomeServices(ids) {
    if (ids.length) {
      await PurohitService.bulkWrite(ids.map((id, i) => ({ updateOne: { filter: { _id: id, showOnHome: true }, update: { $set: { homeOrder: i + 1 } } } })));
    }
    return this.getAdminCatalog();
  }

  // ── maintenance ────────────────────────────────────────────────────────────

  async removeSamples() {
    const samples = await Pandit.find({ isSample: true }, { _id: 1 }).lean();
    const ids = samples.map((p) => p._id);
    await PurohitService.deleteMany({ $or: [{ isSample: true }, { panditId: { $in: ids } }] });
    await Pandit.deleteMany({ _id: { $in: ids } });
    return this.getAdminCatalog();
  }

  /**
   * One-time import of the catalogue an admin had built in their browser. Idempotent: records whose
   * legacy id was imported before are skipped, so running it twice never duplicates anything.
   */
  async importLegacy({ settings, rituals = [], pandits = [], services = [] }) {
    if (settings) await this.updateSettings(settings);
    const ritualMap = new Map();
    const panditMap = new Map();
    const stats = { rituals: 0, pandits: 0, services: 0 };

    const ritualRows = [...rituals].sort((a, b) => num(a.order) - num(b.order));
    let order = await PurohitRitual.countDocuments({});
    for (const r of ritualRows) {
      const found = await PurohitRitual.findOne({ legacyId: r.id });
      if (found) { ritualMap.set(r.id, found._id); continue; }
      const created = await PurohitRitual.create({ ...pick(r, RITUAL_KEYS.filter((k) => k !== 'categoryId')), legacyId: r.id, order: (order += 1) });
      ritualMap.set(r.id, created._id);
      stats.rituals += 1;
    }
    for (const p of pandits) {
      const found = await Pandit.findOne({ legacyId: p.id });
      if (found) { panditMap.set(p.id, found._id); continue; }
      const created = await Pandit.create({ ...this._cleanPandit(pick(p, PANDIT_KEYS)), isSample: Boolean(p.isSample), legacyId: p.id });
      panditMap.set(p.id, created._id);
      stats.pandits += 1;
    }
    for (const s of services) {
      const panditId = panditMap.get(s.panditId);
      const ritualId = ritualMap.get(s.ritualId);
      if (!panditId || !ritualId) continue;
      if (await PurohitService.exists({ $or: [{ legacyId: s.id }, { panditId, ritualId }] })) continue;
      await PurohitService.create({ ...this._cleanService(pick(s, SERVICE_KEYS)), homeOrder: num(s.homeOrder), panditId, ritualId, isSample: Boolean(s.isSample), legacyId: s.id });
      stats.services += 1;
    }
    return { imported: stats, catalog: await this.getAdminCatalog() };
  }
}

module.exports = { PurohitCatalogService, serializeSettings, serializeRitual, serializePandit, serializeService };
