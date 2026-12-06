import { describe, expect, it } from 'vitest';
import { listMonthPeriodIds, shareForPaycheck, splitEvenly } from './monthlyAllowances';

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
