const { DEFAULT_CART_RAILS } = require('../../constants/checkoutContent');

const IST_OFFSET_MINUTES = 330;

const toMinutes = (hhmm) => {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(String(hhmm || ''));
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};

/**
 * The hours a rail is shown in ("HH:MM", India time). A rail saved by the admin
 * before hours existed has neither field and takes the default of its key; empty
 * strings mean the admin cleared them, so the rail shows all day.
 */
function railWindow(rail = {}) {
  const def = DEFAULT_CART_RAILS.rails.find((r) => r.key === rail.key) || {};
  return { from: rail.showFrom ?? def.showFrom ?? '', to: rail.showTo ?? def.showTo ?? '' };
}

/** Is the rail inside its hours now? `from` → `to` may run past midnight. */
function isRailShowing(rail, now = new Date()) {
  const w = railWindow(rail);
  const from = toMinutes(w.from);
  const to = toMinutes(w.to);
  if (from == null || to == null || from === to) return true;
  const ist = new Date(now.getTime() + IST_OFFSET_MINUTES * 60000);
  const minute = ist.getUTCHours() * 60 + ist.getUTCMinutes();
  return from < to ? minute >= from && minute < to : minute >= from || minute < to;
}

/** "21:00" → "9 PM", "04:30" → "4:30 AM". */
function clockLabel(hhmm) {
  const total = toMinutes(hhmm);
  if (total == null) return '';
  const h = Math.floor(total / 60);
  const min = total % 60;
  return `${h % 12 || 12}${min ? `:${String(min).padStart(2, '0')}` : ''} ${h < 12 ? 'AM' : 'PM'}`;
}

module.exports = { railWindow, isRailShowing, clockLabel, toMinutes };
