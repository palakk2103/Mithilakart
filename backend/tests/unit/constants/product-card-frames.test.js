const { normalizeProductCardFrames, FRAME_SECTIONS } = require('../../../src/constants/productCardFrames');
const { AdminPlatformSettingsService } = require('../../../src/services/admin/AdminPlatformSettingsService');

const svc = () => Object.create(AdminPlatformSettingsService.prototype);

describe('product card frames', () => {
  it('always returns the four sections; a frame needs a usable image to be on', () => {
    const out = normalizeProductCardFrames({
      mithilakart: { enabled: true, imageUrl: '/uploads/cms/frame.webp' },
      mithilak: { enabled: true, imageUrl: '' },
      quickshop: { enabled: true, imageUrl: 'javascript:alert(1)' },
      freshgrocery: { enabled: false, imageUrl: 'https://cdn.example.com/f.webp' },
      bogus: { enabled: true, imageUrl: '/uploads/x.webp' },
    });
    expect(Object.keys(out)).toEqual(FRAME_SECTIONS);
    expect(out.mithilakart).toEqual({ enabled: true, imageUrl: '/uploads/cms/frame.webp' });
    expect(out.mithilak.enabled).toBe(false);
    expect(out.quickshop).toEqual({ enabled: false, imageUrl: '' });
    expect(out.freshgrocery).toEqual({ enabled: false, imageUrl: 'https://cdn.example.com/f.webp' });
  });

  it('is safe for missing or junk input', () => {
    [undefined, null, 'x', [], 5].forEach((v) => {
      const out = normalizeProductCardFrames(v);
      FRAME_SECTIONS.forEach((k) => expect(out[k]).toEqual({ enabled: false, imageUrl: '' }));
    });
  });

  it('admin validation accepts good input and rejects unknown sections, fields and bad urls', () => {
    const s = svc();
    expect(() => s._validateProductCardFrames({ mithilak: { enabled: true, imageUrl: '/uploads/cms/a.webp' }, quickshop: { enabled: false, imageUrl: '' } })).not.toThrow();
    expect(() => s._validateProductCardFrames({ nope: { enabled: true } })).toThrow(/unknown section/);
    expect(() => s._validateProductCardFrames({ mithilak: { color: 'red' } })).toThrow(/unknown field/);
    expect(() => s._validateProductCardFrames({ mithilak: { imageUrl: 'javascript:alert(1)' } })).toThrow(/uploaded image/);
    expect(() => s._validateProductCardFrames({ mithilak: { enabled: 'yes' } })).toThrow(/true or false/);
    expect(() => s._validateProductCardFrames([])).toThrow(/must be an object/);
  });
});
