import { describe, expect, it } from 'vitest';
import {
  allowanceMonthStartId,
  formatAllowancePeriodLabel,
  hasUntrackedAllowanceFunding,
  listAllowancePeriodIds,
  listMonthPeriodIds,
  shareForPaycheck,
  splitEvenly,
} from './monthlyAllowances';

const periods = [
  { id: 'jan2', startDate: '2026-01-16' },
  { id: 'jan1', startDate: '2026-01-02' },
  { id: 'jan3', startDate: '2026-01-30' },
  { id: 'feb1', startDate: '2026-02-13' },
];

describe('listMonthPeriodIds', () => {
  it('lists the paychecks that start in the same month, oldest first', () => {
    expect(listMonthPeriodIds(periods, 'jan2')).toEqual(['jan1', 'jan2', 'jan3']);
    expect(listMonthPeriodIds(periods, 'feb1')).toEqual(['feb1']);
  });

  it('returns just the paycheck when it is unknown', () => {
    expect(listMonthPeriodIds(periods, 'other')).toEqual(['other']);
  });
});

describe('allowance periods', () => {
  const year = [
    { id: 'dec1', startDate: '2025-12-05', endDate: '2025-12-18' },
    { id: 'dec2', startDate: '2025-12-19', endDate: '2026-01-01' },
    { id: 'jan1', startDate: '2026-01-02', endDate: '2026-01-15' },
    { id: 'jan2', startDate: '2026-01-16', endDate: '2026-01-29' },
    { id: 'jan3', startDate: '2026-01-30', endDate: '2026-02-12' },
    { id: 'feb1', startDate: '2026-02-13', endDate: '2026-02-26' },
    { id: 'feb2', startDate: '2026-02-27', endDate: '2026-03-12' },
  ];

  it.each([
    ['dec2', ['dec2', 'jan1']],
    ['jan1', ['dec2', 'jan1']],
    ['jan2', ['jan2', 'jan3', 'feb1']],
    ['feb1', ['jan2', 'jan3', 'feb1']],
    ['feb2', ['feb2']],
    ['dec1', ['dec1']],
  ])('a 2nd-paycheck allowance on %s covers %j', (periodId, expected) => {
    expect(listAllowancePeriodIds(year, periodId, 'second')).toEqual(expected);
  });

  it('uses the calendar month for 1st-paycheck and split allowances', () => {
    expect(listAllowancePeriodIds(year, 'jan2', 'first')).toEqual(['jan1', 'jan2', 'jan3']);
    expect(listAllowancePeriodIds(year, 'jan1', 'split')).toEqual(['jan1', 'jan2', 'jan3']);
  });

  it('returns just the paycheck when it is unknown', () => {
    expect(listAllowancePeriodIds(year, 'other', 'second')).toEqual(['other']);
  });

  it('finds the first paycheck of the month the allowance period started in', () => {
    expect(allowanceMonthStartId(year, 'jan1', 'second')).toBe('dec1');
    expect(allowanceMonthStartId(year, 'jan2', 'second')).toBe('jan1');
    expect(allowanceMonthStartId(year, 'jan2', 'split')).toBe('jan1');
  });

  it('labels a 2nd-paycheck period with its dates, and others with the month', () => {
    expect(formatAllowancePeriodLabel(year, 'jan1', 'second')).toBe('Dec 19 – Jan 15');
    expect(formatAllowancePeriodLabel(year, 'jan1', 'first')).toBe('January');
  });
});

describe('hasUntrackedAllowanceFunding', () => {
  const plan = {
    monthlyIds: new Set(['gas']),
    periods: [
      { id: 'jan2', startDate: '2026-01-16' },
      { id: 'dec1', startDate: '2025-12-05' },
      { id: 'jan1', startDate: '2026-01-02' },
      { id: 'dec2', startDate: '2025-12-19' },
    ],
    paycheckById: new Map([['gas', 'second' as const]]),
    trackingStartDate: '2026-01-02',
  };

  it('identifies funding before tracking, but not a tracked reset or an untracked paycheck', () => {
    expect(hasUntrackedAllowanceFunding(plan, 'jan1', 'gas')).toBe(true);
    expect(hasUntrackedAllowanceFunding(plan, 'jan2', 'gas')).toBe(false);
    expect(hasUntrackedAllowanceFunding(plan, 'dec2', 'gas')).toBe(false);
  });

  it('does not treat funding on the first tracked day as missing', () => {
    expect(
      hasUntrackedAllowanceFunding({ ...plan, trackingStartDate: '2025-12-19' }, 'jan1', 'gas'),
    ).toBe(false);
  });

  it('recognizes the missing previous cycle when history starts on a first paycheck', () => {
    expect(
      hasUntrackedAllowanceFunding({ ...plan, trackingStartDate: '2025-12-05' }, 'dec1', 'gas'),
    ).toBe(true);
  });

  it('does not infer a boundary when it is absent or the requested paycheck is unknown', () => {
    const withoutBoundary = {
      monthlyIds: plan.monthlyIds,
      periods: plan.periods,
      paycheckById: plan.paycheckById,
    };
    expect(hasUntrackedAllowanceFunding(withoutBoundary, 'jan1', 'gas')).toBe(false);
    expect(hasUntrackedAllowanceFunding(withoutBoundary, 'dec1', 'gas')).toBe(true);
    expect(hasUntrackedAllowanceFunding(plan, 'other', 'gas')).toBe(false);
  });
});

describe('splitEvenly', () => {
  it('splits evenly, giving leftover cents to the earliest parts', () => {
    expect(splitEvenly(60000, 2)).toEqual([30000, 30000]);
    expect(splitEvenly(10000, 3)).toEqual([3334, 3333, 3333]);
    expect(splitEvenly(-100, 3)).toEqual([-34, -33, -33]);
  });
});

describe('shareForPaycheck', () => {
  it('gives the whole amount to the chosen paycheck, and none to the others', () => {
    expect([0, 1, 2].map((index) => shareForPaycheck(60000, 3, index, 'first'))).toEqual([
      60000, 0, 0,
    ]);
    expect([0, 1, 2].map((index) => shareForPaycheck(60000, 3, index, 'second'))).toEqual([
      0, 60000, 0,
    ]);
  });

  it('uses the last paycheck when the month has no second one yet', () => {
    expect(shareForPaycheck(60000, 1, 0, 'second')).toBe(60000);
  });

  it('splits evenly when asked', () => {
    expect([0, 1, 2].map((index) => shareForPaycheck(10000, 3, index, 'split'))).toEqual([
      3334, 3333, 3333,
    ]);
  });
});
