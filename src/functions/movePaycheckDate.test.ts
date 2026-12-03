import { describe, expect, it } from 'vitest';
import { movePaycheckDate } from './movePaycheckDate';

const periods = [
  { id: 'a', startDate: '2026-12-04', endDate: '2026-12-17' },
  { id: 'b', startDate: '2026-12-18', endDate: '2026-12-31' },
  { id: 'c', startDate: '2027-01-01', endDate: '2027-01-14' },
];

describe('movePaycheckDate', () => {
  it('moves the payday and shortens the period before it', () => {
    expect(movePaycheckDate(periods, 'b', '2026-12-17')).toEqual({
      changed: [
        { id: 'b', startDate: '2026-12-17', endDate: '2026-12-31' },
        { id: 'a', startDate: '2026-12-04', endDate: '2026-12-16' },
      ],
    });
  });

  it('keeps 14 days for the last period', () => {
    expect(movePaycheckDate(periods, 'c', '2027-01-03')).toEqual({
      changed: [
        { id: 'c', startDate: '2027-01-03', endDate: '2027-01-16' },
        { id: 'b', startDate: '2026-12-18', endDate: '2027-01-02' },
      ],
    });
  });

  it.each([
    ['2026-12-04', 'Pick a date after the Dec 4 paycheck.'],
    ['2027-01-01', 'Pick a date before the Jan 1 paycheck.'],
  ])('refuses %s', (date, error) => {
    expect(movePaycheckDate(periods, 'b', date)).toEqual({ error });
  });
});
