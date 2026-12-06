import { describe, expect, it } from 'vitest';
import { listMonthPeriodIds, splitEvenly } from './monthlyAllowances';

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
