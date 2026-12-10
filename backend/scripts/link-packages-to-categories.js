/**
 * Link Mithilak customisable packages that have no category to the Dwirangman
 * sub-category with the same name, so each package shows on its own sidebar page.
 *
 * Usage:
 *   node scripts/link-packages-to-categories.js          (dry run - prints the plan only)
 *   node scripts/link-packages-to-categories.js --apply  (writes categoryId)
 *
 * Only packages with NO categoryId are touched, and only when exactly one
 * sub-category matches by name. Anything unclear is listed and left alone.
 */
require('dotenv').config();
const mongoose = require('mongoose');

const APPLY = process.argv.includes('--apply');
const ROOT_NAME = /^dwirangman$/i;
// Spelling varies in the data ("Dwiragman" / "Dwirangman"); ignore it and punctuation.
const norm = (s) => String(s || '').toLowerCase().replace(/dwir[a-z]*man/g, '').replace(/&/g, 'and').replace(/[^a-z0-9]+/g, ' ').trim();

(async () => {
  await mongoose.connect(process.env.MONGODB_URI || process.env.MONGO_URI);
  const db = mongoose.connection.db;
  const root = await db.collection('categories').findOne({ name: ROOT_NAME, deletedAt: null });
  if (!root) { console.log('Dwirangman category not found'); process.exit(1); }
  const kids = await db.collection('categories').find({ $or: [{ parentId: root._id }, { parentIds: root._id }], deletedAt: null }).toArray();
  const packages = await db.collection('custom_packages').find({ marketplaceTab: 'mithilak', $or: [{ categoryId: null }, { categoryId: { $exists: false } }] }).toArray();

  let changed = 0;
  for (const p of packages) {
    const hits = kids.filter((k) => norm(k.name) === norm(p.name));
    if (hits.length !== 1) { console.log(`SKIP   ${p.name}  (${hits.length} matching sub-categories)`); continue; }
    console.log(`${APPLY ? 'LINK  ' : 'WOULD '} ${p.name}  ->  ${hits[0].name}`);
    if (APPLY) { await db.collection('custom_packages').updateOne({ _id: p._id }, { $set: { categoryId: hits[0]._id } }); changed++; }
  }
  console.log(APPLY ? `\nUpdated ${changed} package(s).` : '\nDry run only. Re-run with --apply to write.');
  await mongoose.disconnect();
})().catch((e) => { console.error(e); process.exit(1); });
