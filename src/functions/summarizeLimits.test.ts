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

  describe('set to one paycheck', () => {
    const periods = [
      { id: 'p1', startDate: '2026-01-02' },
      { id: 'p2', startDate: '2026-01-16' },
    ];
    const secondOnly = {
      monthlyIds: new Set(['gas']),
      periods,
      paycheckById: new Map([['gas', 'second' as const]]),
    };
    const hasGas = (periodId: string, rows = purchases) =>
      summarizeLimits({ allowances, limits, purchases: rows, periodId, plan: secondOnly }).some(
        (summary) => summary.allowanceId === 'gas',
      );

    it('shows only on its chosen paycheck', () => {
      expect(hasGas('p1')).toBe(false);
      expect(hasGas('p2')).toBe(true);
    });

    it('also shows on another paycheck while that paycheck has purchases for it', () => {
      const withGas = [
        ...purchases,
        { ...row, allowanceId: 'gas', amountCents: 3000, periodId: 'p1' },
      ];
      expect(hasGas('p1', withGas)).toBe(true);
    });
  });

  describe('set to the 2nd paycheck', () => {
    const plan = {
      monthlyIds: new Set(['gas']),
      periods: [
        { id: 'dec1', startDate: '2025-12-05', endDate: '2025-12-18' },
        { id: 'dec2', startDate: '2025-12-19', endDate: '2026-01-01' },
        { id: 'jan1', startDate: '2026-01-02', endDate: '2026-01-15' },
        { id: 'jan2', startDate: '2026-01-16', endDate: '2026-01-29' },
      ],
      paycheckById: new Map([['gas', 'second' as const]]),
    };
    const gasLimits = [{ ...row, allowanceId: 'gas', amountCents: 25000, periodId: null }];
    const gasSpending = [
      { ...row, allowanceId: 'gas', amountCents: 4000, periodId: 'dec1' },
      { ...row, allowanceId: 'gas', amountCents: 30000, periodId: 'dec2' },
      { ...row, allowanceId: 'gas', amountCents: 5000, periodId: 'jan1' },
      { ...row, allowanceId: 'gas', amountCents: 1000, periodId: 'jan2' },
    ];
    const gasOn = (periodId: string) =>
      summarizeLimits({
        allowances,
        limits: gasLimits,
        purchases: gasSpending,
        periodId,
        plan,
      }).find((summary) => summary.allowanceId === 'gas');

    it('counts spending from its paycheck until the next month’s 2nd paycheck', () => {
      expect(gasOn('jan1')).toEqual({
        allowanceId: 'gas',
        allowanceName: 'Gas',
        limitCents: 25000,
        usedCents: 35000,
        monthLabel: 'Dec 19 – Jan 15',
        isDateRange: true,
      });
    });

    it('starts fresh on the next 2nd paycheck, without the last overage', () => {
      expect(gasOn('jan2')).toMatchObject({ limitCents: 25000, usedCents: 1000 });
    });
  });
});
