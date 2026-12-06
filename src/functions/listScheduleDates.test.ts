import { describe, expect, it } from 'vitest';
import type { Schedule } from '../data/schemas';
import { listScheduleDates } from './listScheduleDates';

describe('listScheduleDates', () => {
  it.each<[string, Schedule, string, string, string[]]>([
    [
      'biweekly from Dec 4, 2026',
      { kind: 'interval', every: 2, unit: 'week', startDate: '2026-12-04' },
      '2026-11-01',
      '2027-01-15',
      ['2026-12-04', '2026-12-18', '2027-01-01', '2027-01-15'],
    ],
    [
      'interval skips dates before the range',
      { kind: 'interval', every: 2, unit: 'week', startDate: '2026-12-04' },
      '2026-12-05',
      '2027-01-02',
      ['2026-12-18', '2027-01-01'],
    ],
    [
      'every 10 days',
      { kind: 'interval', every: 10, unit: 'day', startDate: '2027-01-01' },
      '2027-01-01',
      '2027-01-31',
      ['2027-01-01', '2027-01-11', '2027-01-21', '2027-01-31'],
    ],
    [
      'monthly on the 31st falls back to the last day',
      { kind: 'monthlyOnDay', day: 31 },
      '2027-01-01',
      '2027-04-30',
      ['2027-01-31', '2027-02-28', '2027-03-31', '2027-04-30'],
    ],
    [
      'monthly on the 29th in a leap year',
      { kind: 'monthlyOnDay', day: 29 },
      '2028-02-01',
      '2028-03-31',
      ['2028-02-29', '2028-03-29'],
    ],
    [
      'monthly on a day respects the start date',
      { kind: 'monthlyOnDay', day: 5, startDate: '2027-02-10' },
      '2027-01-01',
      '2027-04-30',
      ['2027-03-05', '2027-04-05'],
    ],
    [
      'first Friday',
      { kind: 'monthlyOnWeekday', weekday: 5, week: 1 },
      '2027-01-01',
      '2027-03-31',
      ['2027-01-01', '2027-02-05', '2027-03-05'],
    ],
    [
      'last Friday',
      { kind: 'monthlyOnWeekday', weekday: 5, week: -1 },
      '2027-01-01',
      '2027-03-31',
      ['2027-01-29', '2027-02-26', '2027-03-26'],
    ],
    [
      'quarterly from a mid-month start',
      { kind: 'everyFewMonths', months: 3, startDate: '2026-11-15' },
      '2027-01-01',
      '2027-12-31',
      ['2027-02-15', '2027-05-15', '2027-08-15', '2027-11-15'],
    ],
    [
      'every 2 months from the 31st',
      { kind: 'everyFewMonths', months: 2, startDate: '2026-10-31' },
      '2026-11-01',
      '2027-05-31',
      ['2026-12-31', '2027-02-28', '2027-04-30'],
    ],
    [
      'every 5 months',
      { kind: 'everyFewMonths', months: 5, startDate: '2026-01-10' },
      '2026-01-01',
      '2027-12-31',
      ['2026-01-10', '2026-06-10', '2026-11-10', '2027-04-10', '2027-09-10'],
    ],
    [
      'twice a year from the 31st',
      { kind: 'everyFewMonths', months: 6, startDate: '2026-08-31' },
      '2026-08-01',
      '2027-12-31',
      ['2026-08-31', '2027-02-28', '2027-08-31'],
    ],
    [
      'yearly on Feb 29 in a common year',
      { kind: 'everyFewMonths', months: 12, startDate: '2028-02-29' },
      '2028-01-01',
      '2030-12-31',
      ['2028-02-29', '2029-02-28', '2030-02-28'],
    ],
    [
      'one time inside the range',
      { kind: 'once', date: '2027-03-10' },
      '2027-03-01',
      '2027-03-31',
      ['2027-03-10'],
    ],
    [
      'one time outside the range',
      { kind: 'once', date: '2027-03-10' },
      '2027-04-01',
      '2027-04-30',
      [],
    ],
  ])('%s', (_name, schedule, fromDate, toDate, expected) => {
    expect(listScheduleDates(schedule, fromDate, toDate)).toEqual(expected);
  });

  it('stops at the end date', () => {
    expect(
      listScheduleDates({ kind: 'monthlyOnDay', day: 1 }, '2027-01-01', '2027-12-31', '2027-03-01'),
    ).toEqual(['2027-01-01', '2027-02-01', '2027-03-01']);
  });
});
