import { describe, expect, it } from 'vitest';
import { findPeriodForDate } from './findPeriodForDate';

const periods = [
  { id: 'p2', startDate: '2026-12-18', endDate: '2026-12-31' },
  { id: 'p1', startDate: '2026-12-04', endDate: '2026-12-17' },
];

describe('findPeriodForDate', () => {
  it.each([
    ['2026-12-04', 'p1'],
    ['2026-12-17', 'p1'],
    ['2026-12-18', 'p2'],
    ['2026-12-31', 'p2'],
  ])('puts %s in %s', (date, expectedId) => {
    expect(findPeriodForDate(date, periods)?.id).toBe(expectedId);
  });

  it('returns undefined when no period covers the date', () => {
    expect(findPeriodForDate('2026-12-03', periods)).toBeUndefined();
    expect(findPeriodForDate('2027-01-01', periods)).toBeUndefined();
  });
});
