import { describe, expect, it } from 'vitest';
import {
  listMonthlyAllowanceHistoryIssues,
  totalOverspentForPeriod,
} from './totalOverspentForPeriod';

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

  describe('listMonthlyAllowanceHistoryIssues', () => {
    const plan = {
      monthlyIds: new Set(['food', 'gas']),
      paycheckById: new Map([
        ['food', 'second' as const],
        ['gas', 'second' as const],
      ]),
      periods: [
        { id: 'dec1', startDate: '2025-12-05' },
        { id: 'dec2', startDate: '2025-12-19' },
        { id: 'jan1', startDate: '2026-01-02' },
        { id: 'jan2', startDate: '2026-01-16' },
      ],
    };
    const limits = [
      limit('food', 10000),
      limit('food', 10000, 'dec2'),
      limit('gas', 5000),
      limit('gas', 5000, 'dec2'),
    ];
    const purchases = [
      purchase('food', 1000, { periodId: 'dec2' }),
      purchase('food', 2000, { periodId: 'jan1' }),
      purchase('gas', 1500, { periodId: 'jan1' }),
      purchase('food', 3000, { periodId: 'jan2' }),
    ];

    it('flags positive spending that relies on ambiguous earlier planned funding without Settings', () => {
      expect(listMonthlyAllowanceHistoryIssues(limits, purchases, 'jan1', plan)).toEqual([
        'food',
        'gas',
      ]);
      expect(listMonthlyAllowanceHistoryIssues(limits, purchases, 'dec2', plan)).toEqual([]);
      expect(listMonthlyAllowanceHistoryIssues(limits, purchases, 'jan2', plan)).toEqual([]);
      expect(listMonthlyAllowanceHistoryIssues(limits, purchases, 'other', plan)).toEqual([]);
    });

    it('resolves the choice with a boundary and charges only the tracked paycheck once', () => {
      const tracked = { ...plan, trackingStartDate: '2026-01-02' };
      expect(listMonthlyAllowanceHistoryIssues(limits, purchases, 'jan1', tracked)).toEqual([]);
      expect(totalOverspentForPeriod(limits, purchases, 'jan1', tracked)).toBe(3500);
      expect(totalOverspentForPeriod(limits, purchases, 'dec2', tracked)).toBe(
        totalOverspentForPeriod(limits, purchases, 'dec2', plan),
      );
      expect(totalOverspentForPeriod(limits, purchases, 'jan2', tracked)).toBe(0);
    });

    it('does not flag known-unfunded sources or a structurally missing funding paycheck', () => {
      expect(
        listMonthlyAllowanceHistoryIssues(
          [...limits, limit('food', 0, 'dec2'), limit('gas', 0, 'dec2')],
          purchases,
          'jan1',
          plan,
        ),
      ).toEqual([]);
      expect(listMonthlyAllowanceHistoryIssues([], purchases, 'jan1', plan)).toEqual([]);
      expect(
        listMonthlyAllowanceHistoryIssues(
          limits,
          [purchase('food', 1000, { periodId: 'dec1' })],
          'dec1',
          plan,
        ),
      ).toEqual([]);
    });

    it('flags only monthly second allowances with positive net spending in this paycheck', () => {
      const used = [
        purchase('food', 1000, { periodId: 'dec2' }),
        purchase('food', 2000, { periodId: 'jan1', deleted: true }),
        purchase('gas', 1000, { periodId: 'jan1' }),
        purchase('gas', -1000, { periodId: 'jan1' }),
        purchase(null, 2000, { periodId: 'jan1' }),
      ];
      expect(listMonthlyAllowanceHistoryIssues(limits, used, 'jan1', plan)).toEqual([]);
      for (const paycheck of ['first', 'split'] as const) {
        expect(
          listMonthlyAllowanceHistoryIssues(limits, purchases, 'jan1', {
            ...plan,
            paycheckById: new Map([
              ['food', paycheck],
              ['gas', paycheck],
            ]),
          }),
        ).toEqual([]);
      }
      expect(
        listMonthlyAllowanceHistoryIssues(limits, purchases, 'jan1', {
          ...plan,
          monthlyIds: new Set(),
        }),
      ).toEqual([]);
    });

    it('uses the effective source override, ignoring deleted and unrelated zero rows', () => {
      expect(
        listMonthlyAllowanceHistoryIssues(
          [...limits, { ...limit('food', 0, 'dec2'), deleted: true }, limit('gas', 0, 'jan1')],
          purchases,
          'jan1',
          plan,
        ),
      ).toEqual(['food', 'gas']);
    });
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

    it('charges only this tracked paycheck’s actual spending when its funding predates tracking', () => {
      const tracked = { ...onSecond, trackingStartDate: '2026-01-02' };
      expect(totalOverspentForPeriod(gasLimits, purchases, 'jan1', tracked)).toBe(5000);
      expect(
        totalOverspentForPeriod(
          gasLimits,
          [
            purchase('gas', 2000, { periodId: 'dec2' }),
            purchase('gas', 1800, { periodId: 'jan1' }),
            purchase('gas', 800, { periodId: 'jan1', deleted: true }),
            purchase(null, 900, { periodId: 'jan1' }),
          ],
          'jan1',
          tracked,
        ),
      ).toBe(1800);
    });

    it('charges actual spending even when the previous funding paycheck is absent from history', () => {
      const tracked = { ...onSecond, trackingStartDate: '2025-12-05' };
      expect(totalOverspentForPeriod(gasLimits, purchases, 'dec1', tracked)).toBe(10000);
      expect(totalOverspentForPeriod(gasLimits, purchases, 'dec2', tracked)).toBe(5000);
      expect(totalOverspentForPeriod(gasLimits, purchases, 'jan2', tracked)).toBe(0);
    });

    it('keeps a reserve funded on the boundary and does not change pre-tracking totals', () => {
      const tracked = { ...onSecond, trackingStartDate: '2025-12-19' };
      const underLimit = [
        purchase('gas', 1000, { periodId: 'dec2' }),
        purchase('gas', 1000, { periodId: 'jan1' }),
      ];
      expect(totalOverspentForPeriod(gasLimits, underLimit, 'jan1', tracked)).toBe(0);
      expect(
        totalOverspentForPeriod(gasLimits, purchases, 'dec2', {
          ...tracked,
          trackingStartDate: '2026-01-02',
        }),
      ).toBe(5000);
    });

    it('does not charge an untracked reserve again across multiple tracked paychecks', () => {
      const tracked = {
        ...onSecond,
        periods: [...onSecond.periods, { id: 'dec3', startDate: '2025-12-31' }],
        trackingStartDate: '2025-12-31',
      };
      const used = [
        purchase('gas', 24000, { periodId: 'dec2' }),
        purchase('gas', 2000, { periodId: 'dec3' }),
        purchase('gas', 3000, { periodId: 'jan1' }),
      ];
      expect(totalOverspentForPeriod(gasLimits, used, 'dec3', tracked)).toBe(2000);
      expect(totalOverspentForPeriod(gasLimits, used, 'jan1', tracked)).toBe(3000);
    });

    it('charges spending when the source paycheck explicitly reserved zero, without Settings', () => {
      const sourceLimits = [...gasLimits, limit('gas', 0, 'dec2')];
      const used = [
        purchase('gas', 1000, { periodId: 'dec2' }),
        purchase('gas', 2000, { periodId: 'jan1' }),
        purchase('gas', 3000, { periodId: 'jan2' }),
      ];
      expect(totalOverspentForPeriod(sourceLimits, used, 'dec2', onSecond)).toBe(1000);
      expect(totalOverspentForPeriod(sourceLimits, used, 'jan1', onSecond)).toBe(2000);
      expect(totalOverspentForPeriod(sourceLimits, used, 'jan2', onSecond)).toBe(0);
    });

    it('does not treat another paycheck’s zero override or a deleted zero as missing funding', () => {
      const used = [purchase('gas', 2000, { periodId: 'jan1' })];
      for (const zero of [
        limit('gas', 0, 'jan1'),
        { ...limit('gas', 0, 'dec2'), deleted: true },
        limit('other', 0, 'dec2'),
      ]) {
        expect(totalOverspentForPeriod([...gasLimits, zero], used, 'jan1', onSecond)).toBe(0);
      }
    });

    it('charges actual spending for a truncated unfunded cycle even without Settings', () => {
      expect(totalOverspentForPeriod(gasLimits, purchases, 'dec1', onSecond)).toBe(10000);
      expect(totalOverspentForPeriod(gasLimits, purchases, 'dec2', onSecond)).toBe(5000);
    });
  });

  it.each(['first', 'split'] as const)(
    'preserves ordinary monthly %s spending with a mid-month tracking boundary',
    (paycheck) => {
      const tracked = {
        ...plan,
        paycheckById: new Map([['food', paycheck]]),
        trackingStartDate: '2026-01-16',
      };
      expect(
        totalOverspentForPeriod(
          limits,
          [purchase('food', 1000, { periodId: 'jan2' })],
          'jan2',
          tracked,
        ),
      ).toBe(0);
    },
  );
});
