const { normalizeProductCardFrames, FRAME_SECTIONS, FRAME_DEFAULTS } = require('../../../src/constants/productCardFrames');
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
    expect(out.mithilakart).toEqual({ ...FRAME_DEFAULTS, enabled: true, imageUrl: '/uploads/cms/frame.webp' });
    expect(out.mithilak.enabled).toBe(false);
    expect(out.quickshop).toEqual({ ...FRAME_DEFAULTS });
    expect(out.freshgrocery).toEqual({ ...FRAME_DEFAULTS, imageUrl: 'https://cdn.example.com/f.webp' });
  });

  it('is safe for missing or junk input', () => {
    [undefined, null, 'x', [], 5].forEach((v) => {
      const out = normalizeProductCardFrames(v);
      FRAME_SECTIONS.forEach((k) => expect(out[k]).toEqual({ ...FRAME_DEFAULTS }));
    });
  });

  it('fit and spacing are kept inside their limits; junk falls back to the defaults', () => {
    const out = normalizeProductCardFrames({
      mithilakart: { imageUrl: '/uploads/a.webp', fit: 'cover', padTop: 25.55, padSide: 99, padBottom: -3 },
      mithilak: { imageUrl: '/uploads/b.webp', fit: 'weird', padTop: 'x', padSide: NaN },
    });
    expect(out.mithilakart).toMatchObject({ fit: 'cover', padTop: 25.6, padSide: 30, padBottom: 0 });
    expect(out.mithilak).toMatchObject({ fit: 'smart', padTop: FRAME_DEFAULTS.padTop, padSide: FRAME_DEFAULTS.padSide });
  });

  it('admin validation accepts good input and rejects unknown sections, fields and bad urls', () => {
    const s = svc();
    expect(() => s._validateProductCardFrames({ mithilak: { enabled: true, imageUrl: '/uploads/cms/a.webp' }, quickshop: { enabled: false, imageUrl: '' } })).not.toThrow();
    expect(() => s._validateProductCardFrames({ mithilak: { fit: 'cover', padTop: 22, padSide: 8, padBottom: 20 } })).not.toThrow();
    expect(() => s._validateProductCardFrames({ mithilak: { fit: 'tile' } })).toThrow(/fit must be one of/);
    expect(() => s._validateProductCardFrames({ mithilak: { padSide: 31 } })).toThrow(/padSide must be a number between 0 and 30/);
    expect(() => s._validateProductCardFrames({ mithilak: { padTop: '10' } })).toThrow(/padTop/);
    expect(() => s._validateProductCardFrames({ nope: { enabled: true } })).toThrow(/unknown section/);
    expect(() => s._validateProductCardFrames({ mithilak: { color: 'red' } })).toThrow(/unknown field/);
    expect(() => s._validateProductCardFrames({ mithilak: { imageUrl: 'javascript:alert(1)' } })).toThrow(/uploaded image/);
    expect(() => s._validateProductCardFrames({ mithilak: { enabled: 'yes' } })).toThrow(/true or false/);
    expect(() => s._validateProductCardFrames([])).toThrow(/must be an object/);
  });
});
