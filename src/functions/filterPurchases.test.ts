import { describe, expect, it } from 'vitest';
import { filterPurchases, NO_ALLOWANCE } from './filterPurchases';

const purchases = [
  { id: 'a', merchant: 'Costco', note: 'Groceries run', allowanceId: 'food' },
  { id: 'b', merchant: 'Maverik', note: '', allowanceId: 'gas' },
  { id: 'c', merchant: '', note: 'Parking', allowanceId: null },
];
const allowanceName = (id: string) => ({ food: 'Groceries', gas: 'Gas' })[id];
const ids = (list: { id: string }[]) => list.map((row) => row.id);

describe('filterPurchases', () => {
  it.each([
    ['', 'all', ['a', 'b', 'c']],
    ['costco', 'all', ['a']],
    ['parking', 'all', ['c']],
    ['gas', 'all', ['b']],
    ['', 'food', ['a']],
    ['', NO_ALLOWANCE, ['c']],
    ['costco', 'gas', []],
  ])('search "%s" in allowance %s → %j', (search, allowanceId, expected) => {
    expect(ids(filterPurchases(purchases, { search, allowanceId }, allowanceName))).toEqual(
      expected,
    );
  });

  it('finds non-budget spending by name', () => {
    expect(
      ids(filterPurchases(purchases, { search: 'non-budget', allowanceId: 'all' }, allowanceName)),
    ).toEqual(['c']);
  });
});
