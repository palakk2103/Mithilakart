/**
 * Purohit catalogue service against a real MongoDB (set PUROHIT_TEST_MONGO, e.g. a throw-away local mongod).
 * Skipped when it is not set so the normal unit run never touches a shared database.
 */
const mongoose = require('mongoose');
const { PurohitCatalogService } = require('../../../src/services/purohit/PurohitCatalogService');

const URI = process.env.PUROHIT_TEST_MONGO;
const d = URI ? describe : describe.skip;

d('PurohitCatalogService', () => {
  const svc = new PurohitCatalogService();
  beforeAll(async () => { await mongoose.connect(URI); await mongoose.connection.dropDatabase(); });
  afterAll(async () => { await mongoose.connection.dropDatabase(); await mongoose.disconnect(); });

  it('creates rituals in order and moves one when `order` is given', async () => {
    const a = await svc.saveRitual(null, { name: 'Satyanarayan Puja' });
    const b = await svc.saveRitual(null, { name: 'Vivah Puja' });
    const c = await svc.saveRitual(null, { name: 'Griha Pravesh' });
    let { catalog } = await svc.saveRitual(c.id, { order: 1 });
    expect(catalog.rituals.map((r) => r.name)).toEqual(['Griha Pravesh', 'Satyanarayan Puja', 'Vivah Puja']);
    expect(catalog.rituals.map((r) => r.order)).toEqual([1, 2, 3]);
    expect([a.id, b.id].every(Boolean)).toBe(true);
  });

  it('saves a pandit with assignments, one card per ritual, and keeps the phone out of the public catalogue', async () => {
    const { catalog: c0 } = await svc.getAdminCatalog().then((catalog) => ({ catalog }));
    const [r1, r2] = c0.rituals;
    const { id, catalog } = await svc.savePandit(null, { name: 'Pt. Test', phone: '9876543210', assignments: [{ ritualId: r1.id, price: 2000 }, { ritualId: r2.id, price: 3000, mrp: 3500 }] });
    expect(catalog.services.filter((s) => s.panditId === id)).toHaveLength(2);
    expect(catalog.pandits.find((p) => p.id === id).phone).toBe('9876543210');
    const pub = await svc.getPublicCatalog();
    expect(pub.pandits.find((p) => p.id === id).phone).toBeUndefined();
    expect(pub.services).toHaveLength(2);
    // dropping an assignment removes that card
    const after = await svc.savePandit(id, { assignments: [{ ritualId: r1.id, price: 2100 }] });
    const mine = after.catalog.services.filter((s) => s.panditId === id);
    expect(mine).toHaveLength(1);
    expect(mine[0].price).toBe(2100);
  });

  it('rejects a duplicate pandit x ritual card and inactive items vanish from the public catalogue', async () => {
    const cat = await svc.getAdminCatalog();
    const svcRow = cat.services[0];
    await expect(svc.saveService(null, { panditId: svcRow.panditId, ritualId: svcRow.ritualId, price: 1 })).rejects.toThrow(/already has a card/);
    await svc.saveService(svcRow.id, { active: false });
    expect((await svc.getPublicCatalog()).services.find((s) => s.id === svcRow.id)).toBeUndefined();
    await svc.saveService(svcRow.id, { active: true });
  });

  it('home row order and homeOrder on first showOnHome', async () => {
    const { catalog } = await svc.savePandit(null, { name: 'Second', assignments: [{ ritualId: (await svc.getAdminCatalog()).rituals[1].id, price: 10 }] });
    const [x, y] = catalog.services.slice(-2);
    await svc.saveService(x.id, { showOnHome: true });
    await svc.saveService(y.id, { showOnHome: true });
    let cat = await svc.getAdminCatalog();
    const home = cat.services.filter((s) => s.showOnHome).sort((a, b) => a.homeOrder - b.homeOrder);
    expect(home.map((s) => s.id)).toEqual([x.id, y.id]);
    cat = await svc.reorderHomeServices([y.id, x.id]);
    expect(cat.services.filter((s) => s.showOnHome).sort((a, b) => a.homeOrder - b.homeOrder).map((s) => s.id)).toEqual([y.id, x.id]);
  });

  it('deleting a ritual removes its cards; deleting a pandit too', async () => {
    const before = await svc.getAdminCatalog();
    const r = before.rituals[0];
    const after = await svc.deleteRitual(r.id);
    expect(after.services.some((s) => s.ritualId === r.id)).toBe(false);
    expect(after.rituals.map((x) => x.order)).toEqual(after.rituals.map((_, i) => i + 1));
    const p = after.pandits[0];
    const after2 = await svc.deletePandit(p.id);
    expect(after2.services.some((s) => s.panditId === p.id)).toBe(false);
  });

  it('settings are whitelisted and import is idempotent', async () => {
    const cat = await svc.updateSettings({ heading: 'Purohit Seva', evil: 1 });
    expect(cat.settings.heading).toBe('Purohit Seva');
    expect(cat.settings.evil).toBeUndefined();
    const payload = {
      rituals: [{ id: 'old-r1', name: 'Mundan', order: 1, image: '/purohit/rituals/mundan.svg' }],
      pandits: [{ id: 'old-p1', name: 'Old Pandit', isSample: true }],
      services: [{ id: 'old-s1', panditId: 'old-p1', ritualId: 'old-r1', price: 1800, showOnHome: true, homeOrder: 1 }, { id: 'bad', panditId: 'x', ritualId: 'y', price: 1 }],
    };
    const first = await svc.importLegacy(payload);
    expect(first.imported).toEqual({ rituals: 1, pandits: 1, services: 1 });
    const second = await svc.importLegacy(payload);
    expect(second.imported).toEqual({ rituals: 0, pandits: 0, services: 0 });
    const removed = await svc.removeSamples();
    expect(removed.pandits.some((p) => p.name === 'Old Pandit')).toBe(false);
  });
});
