import { describe, expect, it } from 'vitest';
import { summarizeLimits } from './summarizeLimits';

const row = { deleted: false };
const categories = [
  { ...row, id: 'food', name: 'Groceries' },
  { ...row, id: 'gas', name: 'Gas' },
  { ...row, id: 'fun', name: 'Entertainment' },
  { ...row, id: 'misc', name: 'Misc' },
];
const limits = [
  { ...row, categoryId: 'food', amountCents: 40000, periodId: null },
  { ...row, categoryId: 'gas', amountCents: 15000, periodId: null },
  { ...row, categoryId: 'gas', amountCents: 20000, periodId: 'p1' },
];
const purchases = [
  { ...row, categoryId: 'food', amountCents: 5000, periodId: 'p1' },
  { ...row, categoryId: 'food', amountCents: 2500, periodId: 'p1' },
  { ...row, categoryId: 'food', amountCents: 9999, periodId: 'p2' },
  { ...row, categoryId: 'fun', amountCents: 1200, periodId: 'p1' },
  { deleted: true, categoryId: 'misc', amountCents: 800, periodId: 'p1' },
];

describe('summarizeLimits', () => {
  it('totals this period’s spending per category against its limit', () => {
    expect(summarizeLimits({ categories, limits, purchases, periodId: 'p1' })).toEqual([
      { categoryId: 'gas', categoryName: 'Gas', limitCents: 20000, usedCents: 0 },
      { categoryId: 'food', categoryName: 'Groceries', limitCents: 40000, usedCents: 7500 },
      { categoryId: 'fun', categoryName: 'Entertainment', limitCents: null, usedCents: 1200 },
    ]);
  });

  it('uses the default limit when the period has no override', () => {
    const [gas] = summarizeLimits({ categories, limits, purchases, periodId: 'p2' });
    expect(gas).toMatchObject({ categoryId: 'gas', limitCents: 15000 });
  });
});
