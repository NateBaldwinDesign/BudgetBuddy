import { describe, expect, it } from 'vitest';
import { totalOverspentForPeriod } from './totalOverspentForPeriod';

const limit = (allowanceId: string, amountCents: number, periodId: string | null = null) => ({
  allowanceId,
  amountCents,
  periodId,
  deleted: false,
});
const purchase = (
  allowanceId: string | null,
  amountCents: number,
  extra: { periodId?: string; deleted?: boolean } = {},
) => ({
  allowanceId,
  amountCents,
  periodId: extra.periodId ?? 'p1',
  deleted: extra.deleted ?? false,
});

describe('totalOverspentForPeriod', () => {
  it.each([
    ['a $0 allowance', [limit('business', 0)], [purchase('business', 16300)], 16300],
    ['spending under the limit', [limit('food', 50000)], [purchase('food', 20000)], 0],
    ['spending over the limit', [limit('food', 50000)], [purchase('food', 62000)], 12000],
    ['an allowance with no limit', [], [purchase('gifts', 4000)], 4000],
    ['spending with no allowance', [], [purchase(null, 4000)], 0],
    [
      'another paycheck’s spending',
      [limit('food', 0)],
      [purchase('food', 4000, { periodId: 'p2' })],
      0,
    ],
    ['removed purchases', [limit('food', 0)], [purchase('food', 4000, { deleted: true })], 0],
    [
      'this paycheck’s own limit',
      [limit('food', 0), limit('food', 10000, 'p1')],
      [purchase('food', 12000)],
      2000,
    ],
  ])('%s', (_label, limits, purchases, expected) => {
    expect(totalOverspentForPeriod(limits, purchases, 'p1')).toBe(expected);
  });

  it('doesn’t let one allowance’s leftover cover another’s overspending', () => {
    expect(
      totalOverspentForPeriod(
        [limit('food', 50000), limit('business', 0)],
        [purchase('food', 10000), purchase('business', 16300)],
        'p1',
      ),
    ).toBe(16300);
  });
});

describe('monthly allowances', () => {
  const plan = {
    monthlyIds: new Set(['food']),
    periods: [
      { id: 'jan1', startDate: '2026-01-02' },
      { id: 'jan2', startDate: '2026-01-16' },
      { id: 'feb1', startDate: '2026-02-13' },
    ],
  };
  const limits = [limit('food', 60000)];

  it('counts nothing over while the month’s total is under its limit', () => {
    const purchases = [purchase('food', 50000, { periodId: 'jan1' })];
    expect(totalOverspentForPeriod(limits, purchases, 'jan1', plan)).toBe(0);
  });

  it('counts the overage in the paycheck that went past the monthly limit', () => {
    const purchases = [
      purchase('food', 50000, { periodId: 'jan1' }),
      purchase('food', 15000, { periodId: 'jan2' }),
      purchase('food', 99999, { periodId: 'feb1' }),
    ];
    expect(totalOverspentForPeriod(limits, purchases, 'jan1', plan)).toBe(0);
    expect(totalOverspentForPeriod(limits, purchases, 'jan2', plan)).toBe(5000);
  });

  it('does not count an earlier paycheck’s overage again', () => {
    const purchases = [
      purchase('food', 70000, { periodId: 'jan1' }),
      purchase('food', 2000, { periodId: 'jan2' }),
    ];
    expect(totalOverspentForPeriod(limits, purchases, 'jan1', plan)).toBe(10000);
    expect(totalOverspentForPeriod(limits, purchases, 'jan2', plan)).toBe(2000);
  });

  describe('set to the 2nd paycheck', () => {
    const onSecond = {
      monthlyIds: new Set(['gas']),
      periods: [
        { id: 'dec1', startDate: '2025-12-05' },
        { id: 'dec2', startDate: '2025-12-19' },
        { id: 'jan1', startDate: '2026-01-02' },
        { id: 'jan2', startDate: '2026-01-16' },
      ],
      paycheckById: new Map([['gas', 'second' as const]]),
    };
    const gasLimits = [limit('gas', 25000)];
    const purchases = [
      purchase('gas', 10000, { periodId: 'dec1' }),
      purchase('gas', 30000, { periodId: 'dec2' }),
      purchase('gas', 5000, { periodId: 'jan1' }),
      purchase('gas', 1000, { periodId: 'jan2' }),
    ];
    const over = (periodId: string) =>
      totalOverspentForPeriod(gasLimits, purchases, periodId, onSecond);

    it('doesn’t count spending from before the allowance started', () => {
      expect(over('dec2')).toBe(5000);
    });

    it('keeps counting into the next month until the next 2nd paycheck', () => {
      expect(over('jan1')).toBe(5000);
    });

    it('starts fresh on the next 2nd paycheck', () => {
      expect(over('jan2')).toBe(0);
    });
  });
});
