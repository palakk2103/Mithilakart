const { shopStatusForTab, publicShopStatus } = require('../../../src/services/platform/shopHours');

// IST wall-clock time -> Date (IST = UTC+5:30)
const at = (hhmm, ss = 0) => {
  const [h, m] = hhmm.split(':').map(Number);
  return new Date(Date.UTC(2026, 11, 20, h, m, ss) - 330 * 60000);
};
const MIN = 60000;
const HOUR = 60 * MIN;

describe('shop hours: when the status next changes (changesInMs)', () => {
  it('open 06:00-00:00: at 23:00 it closes in 1h', () => {
    const s = shopStatusForTab({}, 'quick_shop', at('23:00'));
    expect(s).toMatchObject({ open: true, changesInMs: HOUR });
  });
  it('one second before midnight: closes in 1s; at midnight it is closed and opens in 6h', () => {
    expect(shopStatusForTab({}, 'quick_shop', at('23:59', 59)).changesInMs).toBe(1000);
    const s = shopStatusForTab({}, 'quick_shop', at('00:00'));
    expect(s).toMatchObject({ open: false, opensAt: '06:00', changesInMs: 6 * HOUR });
  });
  it('closed at 01:52:33 (the client screenshot) opens in 4h 07m 27s', () => {
    const s = shopStatusForTab({}, 'quick_shop', at('01:52', 33));
    expect(s.open).toBe(false);
    expect(s.changesInMs).toBe(4 * HOUR + 7 * MIN + 27 * 1000);
  });
  it('exactly at opening time it is open and closes in 18h', () => {
    expect(shopStatusForTab({}, 'quick_shop', at('06:00'))).toMatchObject({ open: true, changesInMs: 18 * HOUR });
  });
  it('overnight hours (18:00-02:00)', () => {
    const cfg = { shopHours: { open: '18:00', close: '02:00' } };
    expect(shopStatusForTab(cfg, 'quick_shop', at('01:00'))).toMatchObject({ open: true, changesInMs: HOUR });
    expect(shopStatusForTab(cfg, 'quick_shop', at('03:00'))).toMatchObject({ open: false, changesInMs: 15 * HOUR });
  });
  it('no scheduled change for: tab without hours, hours switched off, forced closed, round-the-clock', () => {
    expect(shopStatusForTab({}, 'mithilak', at('03:00')).changesInMs).toBeNull();
    expect(shopStatusForTab({ shopHours: { enabled: false } }, 'quick_shop', at('03:00')).changesInMs).toBeNull();
    const forced = shopStatusForTab({ shopHours: { forceClosed: true } }, 'quick_shop', at('12:00'));
    expect(forced).toMatchObject({ open: false, changesInMs: null });
    expect(shopStatusForTab({ shopHours: { open: '00:00', close: '00:00' } }, 'quick_shop', at('12:00')).changesInMs).toBeNull();
  });
  it('the public status lists both quick tabs with the same field', () => {
    const p = publicShopStatus({}, at('01:00'));
    expect(Object.keys(p).sort()).toEqual(['groceries_fresh', 'quick_shop']);
    expect(p.groceries_fresh.changesInMs).toBe(5 * HOUR);
  });
});
