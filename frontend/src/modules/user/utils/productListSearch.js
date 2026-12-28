import { soldOutLast } from './stock.js';
import { useMemo, useState } from 'react';

/**
 * Search + sort for the "view all" product pages (Trending, Top Selection, Best Quality, Today's Special
 * Deals, You Might Have Missed...). It only ever works on the list the page already shows, so a search
 * on one section can never return a product from another section.
 */

// Header bar and page tint per section (admin Tab Themes drive the CSS variables).
export const SECTION_LOOK = {
  mithilakart: { bar: 'bg-[color:var(--mk-dark,#3E5A44)]', page: 'bg-[color:var(--mk-light,#f4faf6)]' },
  mithilak: { bar: 'bg-[color:var(--ml-primary,#207C8A)]', page: 'bg-[color:var(--ml-light,#F5F9FA)]' },
  quickshop: { bar: 'bg-[color:var(--qs-primary,#F26522)]', page: 'bg-[color:var(--qs-light,#FFF5EE)]' },
  freshgrocery: { bar: 'bg-[color:var(--fg-primary,#D9A21B)]', page: 'bg-[color:var(--fg-light,#FFF8EE)]' },
};

export const SORT_OPTIONS = [
  { key: 'relevance', label: 'Recommended' },
  { key: 'price-asc', label: 'Price: Low to High' },
  { key: 'price-desc', label: 'Price: High to Low' },
  { key: 'discount', label: 'Discount: High to Low' },
  { key: 'rating', label: 'Rating: High to Low' },
  { key: 'name-asc', label: 'Name: A to Z' },
];

const text = (v) => {
  if (typeof v === 'string') return v;
  if (v && typeof v === 'object') return text(v.name || v.title || v.label || '');
  return '';
};
// Cards from mapProductForCard carry display strings ("₹1,299"), home sections carry plain numbers.
const num = (v) => {
  if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
  if (typeof v === 'string') {
    const n = parseFloat(v.replace(/[^0-9.]/g, ''));
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
};

/** The few fields every list item (home section, rail, deal, offer) can carry under different names. */
export const listFields = (item) => {
  const p = item?.product && typeof item.product === 'object' ? item.product : {};
  const price = num(item?.price ?? p.price ?? item?.sellingPrice ?? p.sellingPrice);
  const mrp = num(item?.mrp ?? item?.oldPrice ?? p.mrp ?? p.oldPrice);
  return {
    name: text(item?.name) || text(item?.title) || text(p.name) || text(p.title),
    brand: text(item?.brand) || text(p.brand) || text(item?.brandName) || text(p.brandName),
    category: text(item?.category) || text(item?.categoryName) || text(p.category) || text(p.categoryName),
    price,
    mrp,
    rating: num(item?.rating ?? p.rating),
    discount: mrp > price && price > 0 ? (mrp - price) / mrp : 0,
  };
};

/** lower-case, accents and apostrophes dropped, punctuation = space. "Men's  Khadi-Kurta" -> "mens khadi kurta". */
export const normalizeText = (s) =>
  String(s || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/['’`]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

/**
 * Every word the shopper typed must appear in the product's name, brand or category, in any order and
 * as part of a word ("khadi kurta", "kurta khadi", "hand khad" all find "Men's Handspun Khadi Kurta").
 * Returns 0 for no match, 2 when the name itself matches, 1 when only brand/category does.
 */
export const matchScore = (item, query) => {
  const words = normalizeText(query).split(' ').filter(Boolean);
  if (!words.length) return 1;
  const f = listFields(item);
  const name = normalizeText(f.name);
  const all = `${name} ${normalizeText(f.brand)} ${normalizeText(f.category)}`;
  if (!words.every((w) => all.includes(w))) return 0;
  return words.every((w) => name.includes(w)) ? 2 : 1;
};

const byNumber = (get, dir) => (a, b) => {
  const x = get(a);
  const y = get(b);
  // Items without a price / rating always sink to the bottom, whichever way it is sorted.
  if (!x && !y) return 0;
  if (!x) return 1;
  if (!y) return -1;
  return dir === 'asc' ? x - y : y - x;
};

export const sortItems = (items, sort) => {
  const list = [...items];
  switch (sort) {
    case 'price-asc': return list.sort(byNumber((i) => listFields(i).price, 'asc'));
    case 'price-desc': return list.sort(byNumber((i) => listFields(i).price, 'desc'));
    case 'discount': return list.sort(byNumber((i) => listFields(i).discount, 'desc'));
    case 'rating': return list.sort(byNumber((i) => listFields(i).rating, 'desc'));
    case 'name-asc': return list.sort((a, b) => listFields(a).name.localeCompare(listFields(b).name, undefined, { sensitivity: 'base' }));
    default: return list;
  }
};

/** Pure version (testable): search then sort. */
export const searchAndSort = (items, query, sort) => {
  const source = Array.isArray(items) ? items : [];
  const q = normalizeText(query);
  let list = source;
  if (q) {
    const scored = source.map((item, index) => ({ item, index, score: matchScore(item, q) })).filter((r) => r.score > 0);
    // "Recommended" while searching puts name matches ahead of brand-only matches (stable otherwise).
    if (!sort || sort === 'relevance') scored.sort((a, b) => b.score - a.score || a.index - b.index);
    list = scored.map((r) => r.item);
  }
  return soldOutLast(sortItems(list, sort));
};

export default function useProductListTools(items) {
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('relevance');
  const filtered = useMemo(() => searchAndSort(items, query, sort), [items, query, sort]);
  return { query, setQuery, sort, setSort, filtered, total: Array.isArray(items) ? items.length : 0, isSearching: !!normalizeText(query) };
}
