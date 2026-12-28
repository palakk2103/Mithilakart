const { resolveProductIds, runStockedListingQuery, parseListingQuery } = require('../../../src/utils/listingQuery');

const listing = (id, price) => ({ _id: `l${id}`, productId: `p${id}`, price });
// p1, p3, p5 can be ordered; p2 and p4 are sold out. p4 is the cheapest of all.
const LISTINGS = [listing(1, 50), listing(2, 20), listing(3, 30), listing(4, 10), listing(5, 40)];
const IDS = { inStock: ['p1', 'p3', 'p5'], soldOut: ['p2', 'p4'] };

const repo = () => {
  const matching = (filter) => LISTINGS.filter((l) => filter.productId.$in.includes(l.productId));
  return {
    findPublic: async (filter, { sort, skip = 0, limit } = {}) => {
      const rows = matching(filter);
      if (sort?.price) rows.sort((a, b) => (a.price - b.price) * sort.price);
      return rows.slice(skip, limit ? skip + limit : undefined);
    },
    countPublic: async (filter) => matching(filter).length,
  };
};
const run = (query, page = 1, limit = 10) => runStockedListingQuery({
  listingRepo: repo(),
  filter: {},
  productIds: IDS,
  parsed: parseListingQuery(query),
  pagination: { page, limit, skip: (page - 1) * limit },
});
const ids = (result) => result.listings.map((l) => l.productId);

describe('sold-out products in lists', () => {
  it('splits products by what is left to sell (reserved units do not count)', async () => {
    const productRepo = {
      findPublic: async () => [
        { _id: 'a', stock: 5, reservedStock: 0 }, { _id: 'b', stock: 0 },
        { _id: 'c', stock: 2, reservedStock: 2 }, { _id: 'd', stock: 3, reservedStock: 1 },
      ],
    };
    expect(await resolveProductIds(productRepo)).toEqual({ inStock: ['a', 'd'], soldOut: ['b', 'c'] });
  });

  it('come last, each half in the chosen order', async () => {
    const result = await run({ sort: 'price' });
    expect(ids(result)).toEqual(['p3', 'p5', 'p1', 'p4', 'p2']);
    expect(result.total).toBe(5);
    expect(ids(await run({ sort: '-price' }))).toEqual(['p1', 'p5', 'p3', 'p2', 'p4']);
  });

  it('pages run on from the orderable ones into the sold-out ones without repeats', async () => {
    const pages = [];
    for (let page = 1; page <= 3; page += 1) pages.push(await run({ sort: 'price' }, page, 2));
    expect(pages.map(ids)).toEqual([['p3', 'p5'], ['p1', 'p4'], ['p2']]);
    expect(pages.map((p) => p.total)).toEqual([5, 5, 5]);
    expect(await run({ sort: 'price' }, 1, 3)).toMatchObject({ total: 5 });
  });

  it('can be left out with inStock=true', async () => {
    const result = await run({ sort: 'price', inStock: 'true' });
    expect(ids(result)).toEqual(['p3', 'p5', 'p1']);
    expect(result.total).toBe(3);
  });
});
