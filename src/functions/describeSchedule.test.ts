import { describe, expect, it } from 'vitest';
import type { Schedule } from '../data/schemas';
import { describeSchedule } from './describeSchedule';

describe('describeSchedule', () => {
  it.each<[Schedule, string]>([
    [{ kind: 'interval', every: 2, unit: 'week', startDate: '2026-12-04' }, 'Every 2 weeks'],
    [{ kind: 'interval', every: 1, unit: 'week', startDate: '2026-12-04' }, 'Every week'],
    [{ kind: 'interval', every: 10, unit: 'day', startDate: '2026-12-04' }, 'Every 10 days'],
    [{ kind: 'monthlyOnDay', day: 5 }, 'Monthly on the 5th'],
    [{ kind: 'monthlyOnDay', day: 22 }, 'Monthly on the 22nd'],
    [{ kind: 'monthlyOnDay', day: 31 }, 'Monthly on the 31st (or last day)'],
    [{ kind: 'monthlyOnWeekday', weekday: 5, week: 1 }, 'Monthly on the first Friday'],
    [{ kind: 'monthlyOnWeekday', weekday: 1, week: -1 }, 'Monthly on the last Monday'],
    [{ kind: 'everyFewMonths', months: 3, startDate: '2027-01-15' }, 'Quarterly from Jan 15, 2027'],
    [
      { kind: 'everyFewMonths', months: 6, startDate: '2027-01-15' },
      'Twice a year from Jan 15, 2027',
    ],
    [{ kind: 'everyFewMonths', months: 12, startDate: '2027-11-26' }, 'Yearly on Nov 26'],
    [
      { kind: 'everyFewMonths', months: 2, startDate: '2027-01-15' },
      'Every 2 months from Jan 15, 2027',
    ],
    [
      { kind: 'everyFewMonths', months: 1, startDate: '2027-01-15' },
      'Every month from Jan 15, 2027',
    ],
    [{ kind: 'once', date: '2027-03-01' }, 'One time on Mar 1, 2027'],
  ])('describes %o as %j', (schedule, expected) => {
    expect(describeSchedule(schedule)).toBe(expected);
  });
});
