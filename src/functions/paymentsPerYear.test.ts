import { describe, expect, it } from 'vitest';
import { paymentsPerYear } from './paymentsPerYear';

describe('paymentsPerYear', () => {
  it.each([
    [{ kind: 'monthlyOnDay', day: 5 }, 12],
    [{ kind: 'monthlyOnWeekday', weekday: 5, week: 1 }, 12],
    [{ kind: 'interval', every: 2, unit: 'week', startDate: '2026-12-04' }, 26],
    [{ kind: 'interval', every: 30, unit: 'day', startDate: '2026-12-04' }, 365 / 30],
    [{ kind: 'everyFewMonths', months: 3, startDate: '2026-12-04' }, 4],
    [{ kind: 'once', date: '2026-12-04' }, 12],
  ] as const)('%o → %d', (schedule, expected) => {
    expect(paymentsPerYear(schedule)).toBeCloseTo(expected);
  });
});
