const { PackageService } = require('../../../src/services/catalog/PackageService');
const CustomPackage = require('../../../src/models/CustomPackage');

const svc = new PackageService({ platformConfigService: { getConfig: async () => ({}) } });
const base = { _id: 'a'.repeat(24), slug: 's', name: 'Dwirangman Welcome Set', productId: 'b'.repeat(24), fullPrice: 3500, items: [] };

describe('per-package heading (sectionTitle)', () => {
  it('is exposed on the public/admin package payload, empty by default', () => {
    expect(svc._serializePublic({ ...base, sectionTitle: 'Dwirangman Packages' }, 1500).sectionTitle).toBe('Dwirangman Packages');
    expect(svc._serializePublic({ ...base }, 1500).sectionTitle).toBe('');
  });

  it('the model stores it trimmed with an 80 character limit', () => {
    const doc = new CustomPackage({ ...base, productId: 'b'.repeat(24), sectionTitle: '  Dwirangman Packages  ', items: [{ name: 'x' }] });
    expect(doc.sectionTitle).toBe('Dwirangman Packages');
    expect(new CustomPackage({ ...base, items: [{ name: 'x' }], sectionTitle: 'x'.repeat(81) }).validateSync().errors.sectionTitle).toBeDefined();
    expect(new CustomPackage({ ...base, items: [{ name: 'x' }] }).sectionTitle).toBe('');
  });

  it('_clean keeps the field so create/update persist it', () => {
    expect(svc._clean({ sectionTitle: 'Vivah Sets' }).sectionTitle).toBe('Vivah Sets');
  });
});
