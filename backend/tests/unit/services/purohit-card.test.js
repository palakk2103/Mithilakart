const { normalizePurohitCard, DEFAULT_PUROHIT_CARD } = require('../../../src/constants/purohitCard');
const { AdminPlatformSettingsService } = require('../../../src/services/admin/AdminPlatformSettingsService');

const svc = Object.create(AdminPlatformSettingsService.prototype);
const ok = (purohitCard) => expect(() => svc._validateCheckoutSettings({ purohitCard })).not.toThrow();
const bad = (purohitCard) => expect(() => svc._validateCheckoutSettings({ purohitCard })).toThrow();

describe('purohit card style', () => {
  it('defaults reproduce the shipped card', () => {
    expect(normalizePurohitCard(null)).toEqual(DEFAULT_PUROHIT_CARD);
    expect(normalizePurohitCard(undefined).verified.show).toBe(true);
    expect(normalizePurohitCard({}).texts.footer).toBe('Book Your Puja with Trusted Mithila Purohit');
  });

  it('keeps valid admin choices and falls back for the rest', () => {
    const c = normalizePurohitCard({
      texts: { verified: 'Trusted Pandit', footer: '   ' },
      verified: { show: false, bg: '#fff', border: 'red', tick: false },
      badge: { line1Color: '#112233', size: 'large' },
      name: { size: 'huge' },
      templateImage: '/uploads/cms/card.webp',
    });
    expect(c.texts.verified).toBe('Trusted Pandit');
    expect(c.texts.footer).toBe(DEFAULT_PUROHIT_CARD.texts.footer); // blank -> default
    expect(c.verified).toMatchObject({ show: false, tick: false, bg: '#fff', border: DEFAULT_PUROHIT_CARD.verified.border });
    expect(c.badge).toMatchObject({ line1Color: '#112233', line2Color: '#FFE14D', size: 'large' });
    expect(c.name.size).toBe('normal');
    expect(c.templateImage).toBe('/uploads/cms/card.webp');
  });

  it('drops an unsafe template image and strips tags from text', () => {
    const c = normalizePurohitCard({ templateImage: 'javascript:alert(1)', texts: { verified: '<b>Hi</b>' } });
    expect(c.templateImage).toBe('');
    expect(c.texts.verified).toBe('bHi/b');
  });

  it('validator accepts a full valid style', () => {
    ok(DEFAULT_PUROHIT_CARD);
    ok({ templateImage: 'https://cdn.example.com/a.webp', badge: { size: 'small' } });
    ok({ templateImage: '' });
  });

  it('validator rejects bad values', () => {
    bad('x');
    bad({ unknown: 1 });
    bad({ texts: { verified: '' } });
    bad({ texts: { verified: '<script>' } });
    bad({ texts: { nope: 'x' } });
    bad({ verified: { bg: 'green' } });
    bad({ verified: { show: 'yes' } });
    bad({ badge: { size: 'huge' } });
    bad({ templateImage: 'data:image/png;base64,AAAA' });
    bad({ name: { color: '#12' } });
  });
});
