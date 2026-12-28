const { PackageService } = require('../../../src/services/catalog/PackageService');
const CustomPackage = require('../../../src/models/CustomPackage');

const svc = new PackageService({ platformConfigService: { getConfig: async () => ({}) } });
const base = { _id: 'a'.repeat(24), slug: 's', name: 'Welcome Set', productId: 'b'.repeat(24), fullPrice: 3500, items: [] };

describe('package card button text', () => {
  afterEach(() => jest.restoreAllMocks());

  it('is exposed on the package payload, empty by default', () => {
    expect(svc._serializePublic({ ...base, buttonText: 'Build kit' }, 1500).buttonText).toBe('Build kit');
    expect(svc._serializePublic({ ...base }, 1500).buttonText).toBe('');
  });

  it('the model stores it trimmed with a 24 character limit', () => {
    expect(new CustomPackage({ ...base, items: [{ name: 'x' }], buttonText: '  Build kit  ' }).buttonText).toBe('Build kit');
    expect(new CustomPackage({ ...base, items: [{ name: 'x' }], buttonText: 'x'.repeat(25) }).validateSync().errors.buttonText).toBeDefined();
  });

  it('has a second text for the Add to Cart button, with the same rules', () => {
    expect(svc._serializePublic({ ...base, cartButtonText: 'Buy now' }, 1500).cartButtonText).toBe('Buy now');
    expect(svc._serializePublic({ ...base }, 1500).cartButtonText).toBe('');
    expect(new CustomPackage({ ...base, items: [{ name: 'x' }], cartButtonText: '  Buy now  ' }).cartButtonText).toBe('Buy now');
    expect(new CustomPackage({ ...base, items: [{ name: 'x' }], cartButtonText: 'x'.repeat(25) }).validateSync().errors.cartButtonText).toBeDefined();
  });

  it('is copied to every package only when asked', async () => {
    const updateMany = jest.spyOn(CustomPackage, 'updateMany').mockResolvedValue({});
    await svc._shareButtonText({ buttonText: 'Build kit' }, { buttonText: 'Build kit' });
    expect(updateMany).not.toHaveBeenCalled();
    await svc._shareButtonText({ applyButtonTextToAll: true }, { buttonText: 'Build kit', cartButtonText: 'Buy now' });
    expect(updateMany).toHaveBeenCalledWith({ deletedAt: null }, { buttonText: 'Build kit', cartButtonText: 'Buy now' });
    expect(svc._clean({ buttonText: 'Build kit', applyButtonTextToAll: true })).toEqual({ buttonText: 'Build kit' });
  });
});
