import { describe, expect, it } from 'vitest';
import { totalLimitsForPeriod } from './totalLimitsForPeriod';

const limit = (allowanceId: string, amountCents: number, periodId: string | null = null) => ({
  allowanceId,
  amountCents,
  periodId,
  deleted: false,
});

describe('totalLimitsForPeriod', () => {
  it('adds the default limit for each allowance', () => {
    expect(totalLimitsForPeriod([limit('food', 40000), limit('gas', 10000)], 'p1')).toBe(50000);
  });

  it('uses a pay period’s own limit instead of the default for that allowance', () => {
    const limits = [limit('food', 40000), limit('food', 25000, 'p1'), limit('food', 1, 'p2')];
    expect(totalLimitsForPeriod(limits, 'p1')).toBe(25000);
  });

  it('ignores deleted limits', () => {
    expect(totalLimitsForPeriod([{ ...limit('food', 40000), deleted: true }], 'p1')).toBe(0);
  });
});

describe('monthly allowances', () => {
  const plan = {
    monthlyIds: new Set(['food']),
    periods: [
      { id: 'jan1', startDate: '2026-01-02' },
      { id: 'jan2', startDate: '2026-01-16' },
      { id: 'jan3', startDate: '2026-01-30' },
      { id: 'feb1', startDate: '2026-02-13' },
    ],
  };

  it('splits the monthly amount across the paychecks in that month', () => {
    const limits = [limit('food', 60000), limit('gas', 5000)];
    expect(totalLimitsForPeriod(limits, 'jan1', plan)).toBe(25000);
    expect(totalLimitsForPeriod(limits, 'feb1', plan)).toBe(65000);
  });

  it('uses a this-month-only amount stored on the month’s first paycheck', () => {
    const limits = [limit('food', 60000), limit('food', 30000, 'jan1')];
    expect(totalLimitsForPeriod(limits, 'jan2', plan)).toBe(10000);
    expect(totalLimitsForPeriod(limits, 'feb1', plan)).toBe(60000);
  });

  it('puts the whole amount on the chosen paycheck of the month', () => {
    const limits = [limit('food', 60000)];
    const onSecond = { ...plan, paycheckById: new Map([['food', 'second' as const]]) };
    expect(totalLimitsForPeriod(limits, 'jan1', onSecond)).toBe(0);
    expect(totalLimitsForPeriod(limits, 'jan2', onSecond)).toBe(60000);
    expect(totalLimitsForPeriod(limits, 'jan3', onSecond)).toBe(0);
  });
});
