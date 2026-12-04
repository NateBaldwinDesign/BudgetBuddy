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
