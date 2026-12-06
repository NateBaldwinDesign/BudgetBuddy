import { describe, expect, it } from 'vitest';
import { summarizeLimits } from './summarizeLimits';

const row = { deleted: false };
const allowances = [
  { ...row, id: 'food', name: 'Groceries' },
  { ...row, id: 'gas', name: 'Gas' },
  { ...row, id: 'fun', name: 'Entertainment' },
  { ...row, id: 'misc', name: 'Misc' },
];
const limits = [
  { ...row, allowanceId: 'food', amountCents: 40000, periodId: null },
  { ...row, allowanceId: 'gas', amountCents: 15000, periodId: null },
  { ...row, allowanceId: 'gas', amountCents: 20000, periodId: 'p1' },
];
const purchases = [
  { ...row, allowanceId: 'food', amountCents: 5000, periodId: 'p1' },
  { ...row, allowanceId: 'food', amountCents: 2500, periodId: 'p1' },
  { ...row, allowanceId: 'food', amountCents: 9999, periodId: 'p2' },
  { ...row, allowanceId: 'fun', amountCents: 1200, periodId: 'p1' },
  { deleted: true, allowanceId: 'misc', amountCents: 800, periodId: 'p1' },
];

describe('summarizeLimits', () => {
  it('totals this period’s spending per allowance against its limit', () => {
    expect(summarizeLimits({ allowances, limits, purchases, periodId: 'p1' })).toEqual([
      { allowanceId: 'gas', allowanceName: 'Gas', limitCents: 20000, usedCents: 0 },
      { allowanceId: 'food', allowanceName: 'Groceries', limitCents: 40000, usedCents: 7500 },
      { allowanceId: 'fun', allowanceName: 'Entertainment', limitCents: null, usedCents: 1200 },
    ]);
  });

  it('uses the default limit when the period has no override', () => {
    const [gas] = summarizeLimits({ allowances, limits, purchases, periodId: 'p2' });
    expect(gas).toMatchObject({ allowanceId: 'gas', limitCents: 15000 });
  });
});

describe('summarizeLimits for monthly allowances', () => {
  it('shows the whole month’s limit and spending, with the month name', () => {
    const plan = {
      monthlyIds: new Set(['food']),
      periods: [
        { id: 'p1', startDate: '2026-01-02' },
        { id: 'p2', startDate: '2026-01-16' },
      ],
    };
    const result = summarizeLimits({ allowances, limits, purchases, periodId: 'p2', plan });
    expect(result.find((summary) => summary.allowanceId === 'food')).toEqual({
      allowanceId: 'food',
      allowanceName: 'Groceries',
      limitCents: 40000,
      usedCents: 17499,
      monthLabel: 'January',
    });
  });
});
