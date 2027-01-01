/** Purohit booking service against a real MongoDB (PUROHIT_TEST_MONGO); skipped otherwise. */
const mongoose = require('mongoose');
const { PurohitCatalogService } = require('../../../src/services/purohit/PurohitCatalogService');
const { PurohitBookingService } = require('../../../src/services/purohit/PurohitBookingService');

const URI = process.env.PUROHIT_TEST_MONGO;
const d = URI ? describe : describe.skip;

const nextWeekday = (dow) => { const t = new Date(Date.now() + 5.5 * 3600 * 1000); for (let i = 2; i < 30; i += 1) { const x = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate() + i)); if (x.getUTCDay() === dow) return x.toISOString().slice(0, 10); } return null; };

d('PurohitBookingService', () => {
  const catalog = new PurohitCatalogService();
  const svc = new PurohitBookingService({ catalogService: catalog });
  let serviceId; let panditId; let date;
  const form = (over = {}) => ({ date, slot: '08:00 – 10:00 AM', mode: 'in_person', venue: 'home', language: 'Hindi', address: '12 Test Street, Patna', pincode: '800001', name: 'Test Customer', phone: '9876543210', participants: 4, samagri: 'included', notes: '', ...over });

  beforeAll(async () => {
    await mongoose.connect(URI); await mongoose.connection.dropDatabase();
    const r = await catalog.saveRitual(null, { name: 'Griha Pravesh' });
    const p = await catalog.savePandit(null, { name: 'Pt. Booking', phone: '9000000009', workingDays: [1, 2, 3, 4, 5], onlineAvailable: true, assignments: [{ ritualId: r.id, price: 3000 }] });
    const s = p.catalog.services[0];
    await catalog.saveService(s.id, { samagriPrice: 500, travelCharge: 200, online: true });
    serviceId = s.id; panditId = p.id; date = nextWeekday(2);
  });
  afterAll(async () => { await mongoose.connection.dropDatabase(); await mongoose.disconnect(); });

  it('prices the booking on the server and hides the purohit phone until confirmed', async () => {
    const { bookings } = await svc.createOrder({ paymentMethod: 'pay_on_service', items: [{ serviceId, form: form() }] });
    const b = bookings[0];
    expect(b.totals).toMatchObject({ dakshina: 3000, samagri: 500, travel: 200, total: 3700 });
    expect(b.status).toBe('pending_approval');
    expect(b.panditPhone).toBe('');
    expect(b.token).toBeTruthy();
    expect(b.id).toMatch(/^MKP-\d{6}-[A-Z0-9]{4}$/);
    const confirmed = await svc.setStatus(b.id, 'confirmed');
    expect(confirmed.status).toBe('confirmed');
    const mine = await svc.mine({ refs: [{ id: b.id, token: b.token }] });
    expect(mine[0].panditPhone).toBe('9000000009');
    expect(await svc.mine({ refs: [{ id: b.id, token: 'wrong' }] })).toEqual([]);
  });

  it('a taken slot cannot be booked twice, and a failed order creates nothing', async () => {
    await expect(svc.createOrder({ paymentMethod: 'pay_on_service', items: [{ serviceId, form: form() }] })).rejects.toThrow(/just taken/);
    await expect(svc.createOrder({ paymentMethod: 'pay_on_service', items: [
      { serviceId, form: form({ slot: '10:00 AM – 12:00 PM' }) }, { serviceId, form: form() },
    ] })).rejects.toThrow(/just taken/);
    const free = await svc.availability({ panditId });
    expect(free.filter((x) => x.slot === '10:00 AM – 12:00 PM')).toHaveLength(0);
  });

  it('validates date (working day, range), slot and phone', async () => {
    const weekend = nextWeekday(0);
    await expect(svc.createOrder({ paymentMethod: 'upi', items: [{ serviceId, form: form({ date: weekend, slot: '06:00 – 08:00 AM' }) }] })).rejects.toThrow(/not available on this day/);
    await expect(svc.createOrder({ paymentMethod: 'upi', items: [{ serviceId, form: form({ slot: 'midnight' }) }] })).rejects.toThrow(/time slot/);
    await expect(svc.createOrder({ paymentMethod: 'upi', items: [{ serviceId, form: form({ slot: '06:00 – 08:00 AM', phone: '123' }) }] })).rejects.toThrow(/mobile/);
    await expect(svc.createOrder({ paymentMethod: 'upi', items: [{ serviceId, form: form({ slot: '06:00 – 08:00 AM', date: '2020-01-01' }) }] })).rejects.toThrow(/bookable range/);
  });

  it('cancel frees the slot; reschedule request holds the new one; approval moves the booking', async () => {
    const mk = async (slot) => (await svc.createOrder({ paymentMethod: 'upi', items: [{ serviceId, form: form({ slot }) }] })).bookings[0];
    const a = await mk('04:00 – 06:00 PM');
    expect(a.status).toBe('pending_payment');
    const auth = { token: a.token };
    await svc.cancel(a.id, auth, 'changed plans');
    await expect(mk('04:00 – 06:00 PM')).resolves.toBeTruthy(); // slot is free again
    const b = await mk('06:00 – 08:00 PM');
    await svc.setStatus(b.id, 'confirmed');
    const moved = await svc.requestReschedule(b.id, { token: b.token }, { date, slot: '06:00 – 08:00 AM' });
    expect(moved.status).toBe('reschedule_requested');
    await expect(mk('06:00 – 08:00 AM')).rejects.toThrow(/just taken/); // requested slot is held
    const done = await svc.setStatus(b.id, 'rescheduled');
    expect(done.slot).toBe('06:00 – 08:00 AM');
    expect(done.requestedDate).toBeNull();
    await expect(svc.cancel(b.id, { token: 'nope' })).rejects.toThrow(/not found/i);
  });

  it('completion, review and public reviews (first name only)', async () => {
    const x = (await svc.createOrder({ paymentMethod: 'pay_on_service', items: [{ serviceId, form: form({ slot: '06:00 – 08:00 AM', date: nextWeekday(3) }) }] })).bookings[0];
    await svc.setStatus(x.id, 'in_progress');
    await svc.confirmCompletion(x.id, { token: x.token });
    const reviewed = await svc.addReview(x.id, { token: x.token }, { rating: 5, text: 'Very good' });
    expect(reviewed.review.rating).toBe(5);
    await expect(svc.addReview(x.id, { token: x.token }, { rating: 4 })).rejects.toThrow();
    const rv = await svc.reviews();
    expect(rv[0]).toMatchObject({ panditId, rating: 5, name: 'Test' });
  });

  it('a failed checkout gives its slot back, only to its own customer and only before approval', async () => {
    const userId = String(new mongoose.Types.ObjectId());
    const items = [{ serviceId, form: form({ slot: '08:00 – 10:00 AM', date: nextWeekday(4) }) }];
    const first = await svc.createOrder({ paymentMethod: 'pay_on_service', items }, { userId });
    await expect(svc.release(first.orderId, String(new mongoose.Types.ObjectId()))).resolves.toEqual({ released: 0 });
    await expect(svc.release(first.orderId, null)).rejects.toThrow(/not found/i);
    await expect(svc.release(first.orderId, userId)).resolves.toEqual({ released: 1 });

    const again = await svc.createOrder({ paymentMethod: 'pay_on_service', items }, { userId }); // slot is free
    await svc.setStatus(again.bookings[0].id, 'confirmed');
    await expect(svc.release(again.orderId, userId)).resolves.toEqual({ released: 0 });
  });
});
