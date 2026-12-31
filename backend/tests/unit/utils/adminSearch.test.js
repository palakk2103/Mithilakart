const { textSearchFilter, withLookups } = require('../../../src/utils/adminSearch');

describe('admin search helpers', () => {
  const matches = (filter, doc) => filter.$and.every((word) => word.$or.some((c) => {
    const [field, rx] = Object.entries(c)[0];
    return rx.test(String(doc[field] ?? ''));
  }));

  it('needs every word, in any order and case, in one of the fields', () => {
    const doc = { title: 'Zebra Silk Saree', brand: 'Madhubani House' };
    const find = (term) => matches(textSearchFilter(term, ['title', 'brand']), doc);
    expect(find('  SAREE   zebra ')).toBe(true);
    expect(find('madhubani silk')).toBe(true);
    expect(find('zebra cotton')).toBe(false);
  });

  it('gives no filter for an empty box and takes special characters literally', () => {
    expect(textSearchFilter('   ', ['title'])).toBeNull();
    expect(textSearchFilter(undefined, ['title'])).toBeNull();
    expect(matches(textSearchFilter('a.*(', ['title']), { title: 'abc' })).toBe(false);
    expect(matches(textSearchFilter('a.*(', ['title']), { title: 'x a.*( y' })).toBe(true);
  });

  it('fills names from one query and leaves rows without an id alone', async () => {
    const id = 'a'.repeat(24);
    const find = jest.fn(() => ({ select: () => ({ lean: async () => [{ _id: id, name: 'Asha' }] }) }));
    const rows = await withLookups([{ userId: id }, { userId: id }, { userId: null }], [{ key: 'userId', model: { find }, field: 'name', as: 'userName' }]);
    expect(rows.map((r) => r.userName)).toEqual(['Asha', 'Asha', undefined]);
    expect(find).toHaveBeenCalledTimes(1);
  });
});
