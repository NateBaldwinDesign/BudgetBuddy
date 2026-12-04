import { describe, expect, it } from 'vitest';
import { listPastPeriodDates, nearestPeriod } from './listPastPeriodDates';

describe('listPastPeriodDates', () => {
  it('lists earlier pay periods, newest first, ending the day before the earliest one', () => {
    expect(listPastPeriodDates('2026-12-04', 14, 3)).toEqual([
      { id: 'pay-2026-11-20', startDate: '2026-11-20', endDate: '2026-12-03' },
      { id: 'pay-2026-11-06', startDate: '2026-11-06', endDate: '2026-11-19' },
      { id: 'pay-2026-10-23', startDate: '2026-10-23', endDate: '2026-11-05' },
    ]);
  });
});

describe('nearestPeriod', () => {
  const periods = listPastPeriodDates('2026-12-04', 14, 3);

  it('picks the pay period starting closest to a date', () => {
    expect(nearestPeriod('2026-10-22', periods)?.id).toBe('pay-2026-10-23');
    expect(nearestPeriod('2026-11-20', periods)?.id).toBe('pay-2026-11-20');
  });

  it('returns null with no date or no periods', () => {
    expect(nearestPeriod(null, periods)).toBeNull();
    expect(nearestPeriod('2026-11-20', [])).toBeNull();
  });
});
