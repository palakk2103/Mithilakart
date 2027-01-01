const crypto = require('crypto');
const mongoose = require('mongoose');
const { BaseService } = require('../../core/BaseService');
const { AppError } = require('../../utils/AppError');
const PurohitBooking = require('../../models/PurohitBooking');
const PurohitService = require('../../models/PurohitService');
const PurohitRitual = require('../../models/PurohitRitual');
const Pandit = require('../../models/Pandit');
const {
  BOOKING_STATUSES, PAYMENT_STATUSES, CANCELLABLE, RESCHEDULABLE, SLOT_BLOCKING, CONTACT_ALLOWED,
} = require('../../constants/purohitBooking');

/** How long after booking a failed checkout may still take it back. */
const RELEASE_WINDOW_MS = 30 * 60 * 1000;
const pad = (n) => String(n).padStart(2, '0');
const isoDate = (d) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
/** Today's date in India (the service day is an Indian calendar date). */
const todayIST = () => isoDate(new Date(Date.now() + 5.5 * 3600 * 1000));
const addDays = (iso, n) => { const [y, m, d] = iso.split('-').map(Number); return isoDate(new Date(Date.UTC(y, m - 1, d + n))); };
const weekday = (iso) => { const [y, m, d] = iso.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); };
const validIso = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || '')) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`));
const normalizeMobile = (v) => {
  const d = String(v || '').replace(/\D/g, '');
  if (d.length === 12 && d.startsWith('91')) return d.slice(2);
  if (d.length === 11 && d.startsWith('0')) return d.slice(1);
  return d;
};
const keyOf = (panditId, date, slot) => `${panditId}|${date}|${slot}`;
const ms = (d) => (d ? new Date(d).getTime() : null);
const isDup = (e) => e && (e.code === 11000 || /E11000/.test(String(e.message)));

/** Price of one booking — the server is the only price authority. */
const priceBreakdown = (service, form) => {
  const dakshina = Number(service.price) || 0;
  const samagri = form.samagri === 'included' && service.samagriPrice != null ? Number(service.samagriPrice) || 0 : 0;
  const inPerson = form.mode !== 'online';
  const travelKnown = inPerson && service.travelCharge != null;
  const travel = travelKnown ? Number(service.travelCharge) || 0 : 0;
  return { dakshina, samagri, travel, travelPending: inPerson && !travelKnown, total: dakshina + samagri + travel };
};

class PurohitBookingService extends BaseService {
  constructor({ catalogService }) {
    super();
    this.catalog = catalogService;
  }

  // ── shapes ─────────────────────────────────────────────────────────────────

  _toClient(b, { token = false, panditPhone = undefined } = {}) {
    const o = b.toObject ? b.toObject() : b;
    return {
      id: o.code, orderId: o.orderId,
      serviceId: String(o.serviceId), panditId: String(o.panditId), ritualId: String(o.ritualId),
      panditName: o.panditName, ritualName: o.ritualName,
      date: o.date, slot: o.slot, mode: o.mode, venue: o.venue || '', language: o.language || '', address: o.address || '',
      pincode: o.pincode || '', name: o.name, phone: o.phone, participants: o.participants, samagri: o.samagri, notes: o.notes || '',
      customer: o.customer || { name: o.name, phone: o.phone }, totals: o.totals,
      paymentMethod: o.paymentMethod, paymentStatus: o.paymentStatus, status: o.status,
      statusHistory: (o.statusHistory || []).map((h) => ({ status: h.status, at: ms(h.at), by: h.by, note: h.note || '' })),
      createdAt: ms(o.createdAt), requestedDate: o.requestedDate || null, requestedSlot: o.requestedSlot || null,
      customerConfirmedAt: ms(o.customerConfirmedAt),
      review: o.review && o.review.rating ? { rating: o.review.rating, text: o.review.text || '', at: ms(o.review.at) } : null,
      ...(panditPhone !== undefined ? { panditPhone } : {}),
      ...(token ? { token: o.accessToken } : {}),
    };
  }

  /** Customer view: the purohit's phone only once the booking is confirmed. */
  async _forCustomer(docs) {
    const list = Array.isArray(docs) ? docs : [docs];
    const ids = [...new Set(list.map((b) => String(b.panditId)))];
    const pandits = await Pandit.find({ _id: { $in: ids } }, { phone: 1 }).lean();
    const phone = new Map(pandits.map((p) => [String(p._id), p.phone || '']));
    return list.map((b) => this._toClient(b, { token: true, panditPhone: CONTACT_ALLOWED.includes(b.status) ? (phone.get(String(b.panditId)) || '') : '' }));
  }

  // ── rules shared by create / reschedule ────────────────────────────────────

  _checkDate(date, pandit, settings) {
    if (!validIso(date)) return 'Choose the puja date';
    const today = todayIST();
    const min = addDays(today, Math.max(0, Number(settings.minLeadDays) || 0));
    const max = addDays(today, Math.max(1, Number(settings.maxAdvanceDays) || 90));
    if (date < min || date > max) return 'Choose a date within the bookable range';
    const days = Array.isArray(pandit.workingDays) && pandit.workingDays.length ? pandit.workingDays : [0, 1, 2, 3, 4, 5, 6];
    if (!days.includes(weekday(date))) return `${pandit.name} is not available on this day`;
    return null;
  }

  _validateItem(form, { service, pandit, settings }) {
    const errors = {};
    const dateErr = this._checkDate(form.date, pandit, settings);
    if (dateErr) errors.date = dateErr;
    if (!form.slot || !(settings.timeSlots || []).includes(form.slot)) errors.slot = 'Choose a time slot';
    if (!['in_person', 'online'].includes(form.mode)) errors.mode = 'Choose the service type';
    else if (form.mode === 'online' && !(service.online && pandit.onlineAvailable)) errors.mode = 'Online puja is not offered for this service';
    else if (form.mode === 'in_person' && service.inPerson === false) errors.mode = 'In-person puja is not offered for this service';
    if (form.mode === 'in_person') {
      if (!['home', 'temple', 'other'].includes(form.venue)) errors.venue = 'Choose the venue';
      if (String(form.address || '').trim().length < 10) errors.address = 'Enter the full address';
      if (!/^\d{6}$/.test(String(form.pincode || '').trim())) errors.pincode = 'Enter a valid 6-digit PIN code';
    }
    if (!String(form.language || '').trim()) errors.language = 'Choose a language';
    if (String(form.name || '').trim().length < 2) errors.name = 'Enter your name';
    if (!/^[6-9]\d{9}$/.test(normalizeMobile(form.phone))) errors.phone = 'Enter a valid 10-digit mobile number';
    const n = Number(form.participants);
    if (!Number.isFinite(n) || n < 1 || n > 500) errors.participants = 'Enter the number of participants (1–500)';
    return errors;
  }

  async _newCode() {
    for (let i = 0; i < 6; i += 1) {
      const d = new Date(Date.now() + 5.5 * 3600 * 1000);
      const code = `MKP-${String(d.getUTCFullYear()).slice(2)}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}-${crypto.randomBytes(3).toString('hex').slice(0, 4).toUpperCase()}`;
      if (!await PurohitBooking.exists({ code })) return code;
    }
    return `MKP-${Date.now().toString(36).toUpperCase()}`;
  }

  // ── customer ───────────────────────────────────────────────────────────────

  /** Turns the Puja Cart into bookings. All-or-nothing: if any slot is taken, nothing is created. */
  async createOrder({ items, paymentMethod, customer }, { userId = null } = {}) {
    const settings = await this.catalog.getSettings();
    const services = await PurohitService.find({ _id: { $in: items.map((i) => i.serviceId) }, active: true }).lean();
    const panditDocs = await Pandit.find({ _id: { $in: services.map((s) => s.panditId) }, active: true }).lean();
    const ritualDocs = await PurohitRitual.find({ _id: { $in: services.map((s) => s.ritualId) }, active: true }).lean();
    const svcById = new Map(services.map((s) => [String(s._id), s]));
    const panditById = new Map(panditDocs.map((p) => [String(p._id), p]));
    const ritualById = new Map(ritualDocs.map((r) => [String(r._id), r]));

    const issues = [];
    const prepared = items.map((item, index) => {
      const service = svcById.get(String(item.serviceId));
      const pandit = service && panditById.get(String(service.panditId));
      const ritual = service && ritualById.get(String(service.ritualId));
      if (!service || !pandit || !ritual) { issues.push({ field: `items.${index}`, code: 'SERVICE_UNAVAILABLE', message: 'This puja service is not available any more' }); return null; }
      if (pandit.available === false) { issues.push({ field: `items.${index}`, code: 'SERVICE_UNAVAILABLE', message: `${pandit.name} is not accepting bookings right now` }); return null; }
      const form = { ...item.form, phone: normalizeMobile(item.form.phone), name: String(item.form.name || '').trim() };
      const errs = this._validateItem(form, { service, pandit, settings });
      Object.entries(errs).forEach(([k, message]) => issues.push({ field: `items.${index}.${k}`, message }));
      if (Object.keys(errs).length) return null;
      return { index, service, pandit, ritual, form };
    });
    if (issues.length) throw AppError.validation(issues[0].message, issues);

    const keys = prepared.map((p) => keyOf(p.pandit._id, p.form.date, p.form.slot));
    const takenInOrder = keys.map((k, i) => (keys.indexOf(k) !== i ? i : -1)).filter((i) => i >= 0);
    const takenInDb = (await PurohitBooking.find({ slotKeys: { $in: keys } }, { slotKeys: 1 }).lean()).flatMap((b) => b.slotKeys);
    const clashes = new Set([...takenInOrder, ...keys.map((k, i) => (takenInDb.includes(k) ? i : -1)).filter((i) => i >= 0)]);
    if (clashes.size) throw AppError.conflict('One of the slots was just taken — please choose another', [{ code: 'SLOT_TAKEN', itemIndexes: [...clashes] }]);

    const online = paymentMethod !== 'pay_on_service';
    const status = online ? 'pending_payment' : 'pending_approval';
    const orderId = `order_${Date.now().toString(36)}${crypto.randomBytes(2).toString('hex')}`;
    const created = [];
    try {
      for (let i = 0; i < prepared.length; i += 1) {
        const { service, pandit, ritual, form } = prepared[i];
        // eslint-disable-next-line no-await-in-loop
        const doc = await PurohitBooking.create({
          code: await this._newCode(), orderId, accessToken: crypto.randomBytes(16).toString('hex'), userId,
          serviceId: service._id, panditId: pandit._id, ritualId: ritual._id, panditName: pandit.name, ritualName: ritual.name,
          date: form.date, slot: form.slot, mode: form.mode, venue: form.mode === 'in_person' ? form.venue : '',
          language: String(form.language).trim(), address: form.mode === 'in_person' ? String(form.address).trim() : '',
          pincode: form.mode === 'in_person' ? String(form.pincode).trim() : '', name: form.name, phone: form.phone,
          participants: Number(form.participants), samagri: service.samagriPrice == null && form.samagri === 'included' ? 'customer' : (form.samagri || 'customer'),
          notes: String(form.notes || '').trim().slice(0, 1000),
          customer: { name: form.name, phone: form.phone }, totals: priceBreakdown(service, { ...form, samagri: service.samagriPrice == null && form.samagri === 'included' ? 'customer' : form.samagri }),
          paymentMethod, paymentStatus: online ? 'pending' : 'pay_on_service', status,
          statusHistory: [{ status, at: new Date(), by: 'customer', note: 'Booking placed' }],
          slotKeys: [keys[i]],
        });
        created.push(doc);
      }
    } catch (e) {
      if (created.length) await PurohitBooking.deleteMany({ _id: { $in: created.map((c) => c._id) } });
      if (isDup(e)) throw AppError.conflict('One of the slots was just taken — please choose another', [{ code: 'SLOT_TAKEN', itemIndexes: [created.length] }]);
      throw e;
    }
    // Re-read with the secret token so the customer can open these bookings later.
    const fresh = await PurohitBooking.find({ _id: { $in: created.map((c) => c._id) } }).select('+accessToken').lean();
    const order = new Map(created.map((c, i) => [String(c._id), i]));
    fresh.sort((a, b) => order.get(String(a._id)) - order.get(String(b._id)));
    return { orderId, bookings: await this._forCustomer(fresh) };
  }

  /**
   * Takes back the bookings just made by one checkout whose product payment did not go through, so the
   * slot is free again and nothing is left behind. Only the customer's own, unapproved, minutes-old ones.
   */
  async release(orderId, userId) {
    if (!userId) throw AppError.notFound('Booking not found');
    const r = await PurohitBooking.deleteMany({
      orderId, userId, status: 'pending_approval', createdAt: { $gte: new Date(Date.now() - RELEASE_WINDOW_MS) },
    });
    return { released: r.deletedCount || 0 };
  }

  /** The customer's bookings: the ones they hold a token for on this device, plus those of their account. */
  async mine({ refs = [], userId = null }) {
    const byCode = new Map(refs.map((r) => [r.id, r.token]));
    const or = [];
    if (byCode.size) or.push({ code: { $in: [...byCode.keys()] } });
    if (userId) or.push({ userId });
    if (!or.length) return [];
    const docs = await PurohitBooking.find({ $or: or }).select('+accessToken').sort({ createdAt: -1 }).lean();
    const allowed = docs.filter((d) => (userId && String(d.userId) === String(userId)) || byCode.get(d.code) === d.accessToken);
    return this._forCustomer(allowed);
  }

  async _owned(code, { token, userId }) {
    const b = await PurohitBooking.findOne({ code }).select('+accessToken');
    const ok = b && ((token && token === b.accessToken) || (userId && b.userId && String(b.userId) === String(userId)));
    if (!ok) throw AppError.notFound('Booking not found');
    return b;
  }

  _history(status, by, note = '') { return { status, at: new Date(), by, note }; }

  async _finish(b) {
    const fresh = await PurohitBooking.findById(b._id).select('+accessToken');
    return (await this._forCustomer(fresh))[0];
  }

  async cancel(code, auth, reason = '') {
    const b = await this._owned(code, auth);
    if (!CANCELLABLE.includes(b.status)) throw AppError.validation('This booking can no longer be cancelled');
    b.status = 'cancelled_customer';
    if (b.paymentStatus === 'paid') b.paymentStatus = 'refund_pending';
    b.statusHistory.push(this._history('cancelled_customer', 'customer', reason));
    b.slotKeys = undefined;
    b.requestedDate = null;
    b.requestedSlot = null;
    await b.save();
    return this._finish(b);
  }

  async requestReschedule(code, auth, { date, slot }) {
    const b = await this._owned(code, auth);
    if (!RESCHEDULABLE.includes(b.status)) throw AppError.validation('This booking can no longer be rescheduled');
    const [settings, pandit] = await Promise.all([this.catalog.getSettings(), Pandit.findById(b.panditId).lean()]);
    const err = this._checkDate(date, pandit || { name: 'The purohit', workingDays: [] }, settings);
    if (err) throw AppError.validation(err, [{ field: 'date', message: err }]);
    if (!(settings.timeSlots || []).includes(slot)) throw AppError.validation('Choose a time slot', [{ field: 'slot' }]);
    const newKey = keyOf(b.panditId, date, slot);
    if (newKey === keyOf(b.panditId, b.date, b.slot)) throw AppError.validation('Choose a different date or slot');
    b.requestedDate = date;
    b.requestedSlot = slot;
    b.status = 'reschedule_requested';
    b.statusHistory.push(this._history('reschedule_requested', 'customer', `Requested ${date}, ${slot}`));
    b.slotKeys = [keyOf(b.panditId, b.date, b.slot), newKey];
    try { await b.save(); } catch (e) {
      if (isDup(e)) throw AppError.conflict('That slot is already booked — please choose another', [{ code: 'SLOT_TAKEN' }]);
      throw e;
    }
    return this._finish(b);
  }

  async confirmCompletion(code, auth) {
    const b = await this._owned(code, auth);
    const ok = b.status === 'in_progress' || (b.status === 'upcoming' && b.date <= todayIST());
    if (!ok) throw AppError.validation('This puja cannot be marked complete yet');
    b.status = 'completed';
    b.customerConfirmedAt = new Date();
    b.statusHistory.push(this._history('completed', 'customer', 'Customer confirmed completion'));
    b.slotKeys = undefined;
    await b.save();
    return this._finish(b);
  }

  async addReview(code, auth, { rating, text }) {
    const b = await this._owned(code, auth);
    if (b.status !== 'completed' || b.review?.rating) throw AppError.validation('This booking cannot be reviewed');
    b.review = { rating, text: String(text || '').trim().slice(0, 500), at: new Date() };
    await b.save();
    return this._finish(b);
  }

  // ── public ─────────────────────────────────────────────────────────────────

  /** Taken slots (no personal data), so the booking form can grey them out. */
  async availability({ panditId = null } = {}) {
    const rows = await PurohitBooking.find(
      { slotKeys: { $exists: true }, date: { $gte: addDays(todayIST(), -1) }, ...(panditId ? { panditId } : {}) },
      { code: 1, panditId: 1, date: 1, slot: 1, status: 1, requestedDate: 1, requestedSlot: 1 },
    ).limit(5000).lean();
    return rows.map((r) => ({
      id: r.code, panditId: String(r.panditId), date: r.date, slot: r.slot, status: r.status,
      requestedDate: r.requestedDate || null, requestedSlot: r.requestedSlot || null,
    }));
  }

  async reviews() {
    const rows = await PurohitBooking.find({ 'review.rating': { $gt: 0 } }).sort({ 'review.at': -1 }).limit(500).lean();
    return rows.map((r) => ({
      id: r.code, panditId: String(r.panditId), ritualName: r.ritualName,
      name: String(r.name || 'Customer').trim().split(/\s+/)[0], rating: r.review.rating, text: r.review.text || '', at: ms(r.review.at),
    }));
  }

  // ── admin ──────────────────────────────────────────────────────────────────

  async listAdmin() {
    const docs = await PurohitBooking.find({}).sort({ createdAt: -1 }).limit(2000).lean();
    return docs.map((d) => this._toClient(d));
  }

  async _byCode(code) {
    const b = await PurohitBooking.findOne({ code });
    if (!b) throw AppError.notFound('Booking not found');
    return b;
  }

  async setStatus(code, status, note = '') {
    if (!BOOKING_STATUSES.includes(status)) throw AppError.validation('Unknown booking status');
    const b = await this._byCode(code);
    b.statusHistory.push(this._history(status, 'admin', note));
    // Approving a reschedule moves the booking to the requested date and slot.
    if (status === 'rescheduled' && b.requestedDate) {
      b.date = b.requestedDate;
      b.slot = b.requestedSlot;
      b.requestedDate = null;
      b.requestedSlot = null;
    }
    b.status = status;
    if (SLOT_BLOCKING.includes(status)) {
      const keys = [keyOf(b.panditId, b.date, b.slot)];
      if (status === 'reschedule_requested' && b.requestedDate) keys.push(keyOf(b.panditId, b.requestedDate, b.requestedSlot));
      b.slotKeys = keys;
    } else {
      b.slotKeys = undefined;
    }
    try { await b.save(); } catch (e) {
      if (isDup(e)) throw AppError.conflict('That slot is already taken by another booking', [{ code: 'SLOT_TAKEN' }]);
      throw e;
    }
    return this._toClient(b);
  }

  async setPaymentStatus(code, paymentStatus) {
    if (!PAYMENT_STATUSES.includes(paymentStatus)) throw AppError.validation('Unknown payment status');
    const b = await this._byCode(code);
    b.paymentStatus = paymentStatus;
    await b.save();
    return this._toClient(b);
  }

  async remove(code) {
    const r = await PurohitBooking.findOneAndDelete({ code });
    if (!r) throw AppError.notFound('Booking not found');
    return { id: code };
  }
}

module.exports = { PurohitBookingService, priceBreakdown, todayIST, normalizeMobile, mongoose };
