/** Shared by the search boxes of the admin list pages. */
import { extractList } from './mappers';

/** True when the text typed is in any of the values. Outer spaces and capitals do not matter. */
export const matchesSearch = (query, ...values) => {
  const q = String(query || '').trim().toLowerCase();
  return !q || values.some((v) => String(v ?? '').toLowerCase().includes(q));
};

/**
 * Admin lists answer with 20 rows unless asked, and with 100 at most. A search
 * box that filters on the screen has to hold every record, so walk the pages.
 */
export const fetchAllPages = async (request, params = {}, maxPages = 20) => {
  const all = [];
  const seen = new Set();
  for (let page = 1; page <= maxPages; page += 1) {
    const res = await request({ ...params, page, limit: 100 });
    if (res.error) return all.length ? { data: all, error: null } : res;
    const items = extractList(res.data);
    const fresh = items.filter((item) => {
      const id = item?._id || item?.id;
      if (!id) return true;
      if (seen.has(String(id))) return false;
      seen.add(String(id));
      return true;
    });
    all.push(...fresh);
    if (items.length < 100 || !fresh.length) break;
  }
  return { data: all, error: null };
};
