/**
 * Helpers for the admin panel's search boxes: a text filter, and the names behind
 * the ids a list row carries (so a list can show them and be searched by them).
 */
const MAX_TERM_LENGTH = 80;
const MAX_WORDS = 8;

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const cleanTerm = (raw) => String(raw ?? '').replace(/\s+/g, ' ').trim().slice(0, MAX_TERM_LENGTH);

/** Every word typed must appear in one of the fields, in any case. Null when nothing was typed. */
function textSearchFilter(raw, fields) {
  const words = cleanTerm(raw).split(' ').filter(Boolean).slice(0, MAX_WORDS);
  if (!words.length) return null;
  return {
    $and: words.map((word) => {
      const rx = new RegExp(escapeRegex(word), 'i');
      return { $or: fields.map((field) => ({ [field]: rx })) };
    }),
  };
}

/**
 * Plain copies of `rows` with `as` filled from the record each `key` points to.
 * One query per lookup, however long the list is.
 */
async function withLookups(rows, lookups) {
  const out = (rows || []).map((row) => (row?.toObject ? row.toObject() : { ...row }));
  await Promise.all(lookups.map(async ({ key, model, field, as }) => {
    const ids = [...new Set(out.map((r) => String(r[key] || '')).filter((id) => /^[a-f0-9]{24}$/i.test(id)))];
    if (!ids.length) return;
    const found = await model.find({ _id: { $in: ids } }).select(field).lean();
    const values = new Map(found.map((doc) => [String(doc._id), doc[field]]));
    out.forEach((r) => {
      const value = values.get(String(r[key]));
      if (value) r[as] = value;
    });
  }));
  return out;
}

module.exports = { escapeRegex, cleanTerm, textSearchFilter, withLookups };
