import { describe, expect, it } from 'vitest';
import type { Schedule } from '../data/schemas';
import { createScheduleForChoice, getScheduleChoice } from './scheduleChoice';

const biweekly: Schedule = { kind: 'interval', every: 2, unit: 'week', startDate: '2026-12-04' };

describe('getScheduleChoice', () => {
  it.each([
    [biweekly, 'weeks'],
    [{ kind: 'interval', every: 30, unit: 'day', startDate: '2026-12-04' }, 'days'],
    [{ kind: 'monthlyOnDay', day: 5 }, 'monthlyOnDay'],
    [{ kind: 'everyFewMonths', months: 3, startDate: '2027-01-15' }, 'quarterly'],
    [{ kind: 'everyFewMonths', months: 6, startDate: '2027-01-15' }, 'twiceAYear'],
    [{ kind: 'everyFewMonths', months: 12, startDate: '2027-01-15' }, 'yearly'],
    [{ kind: 'everyFewMonths', months: 2, startDate: '2027-01-15' }, 'months'],
    [{ kind: 'once', date: '2027-01-15' }, 'once'],
  ] as const)('maps %o to %s', (schedule, choice) => {
    expect(getScheduleChoice(schedule)).toBe(choice);
  });
});

describe('createScheduleForChoice', () => {
  it('keeps the start date when switching', () => {
    expect(createScheduleForChoice('yearly', biweekly, '2026-01-01')).toEqual({
      kind: 'everyFewMonths',
      months: 12,
      startDate: '2026-12-04',
    });
    expect(createScheduleForChoice('once', biweekly, '2026-01-01')).toEqual({
      kind: 'once',
      date: '2026-12-04',
    });
  });

  it('starts every few months at every 2 months', () => {
    expect(createScheduleForChoice('months', biweekly, '2026-01-01')).toEqual({
      kind: 'everyFewMonths',
      months: 2,
      startDate: '2026-12-04',
    });
  });

  it('uses the date to pick the day or weekday', () => {
    expect(createScheduleForChoice('monthlyOnDay', biweekly, '2026-01-01')).toEqual({
      kind: 'monthlyOnDay',
      day: 4,
    });
    expect(createScheduleForChoice('monthlyOnWeekday', biweekly, '2026-01-01')).toEqual({
      kind: 'monthlyOnWeekday',
      weekday: 5,
      week: 1,
    });
  });

  it('falls back to the given date when the schedule has none', () => {
    expect(
      createScheduleForChoice('weeks', { kind: 'monthlyOnDay', day: 5 }, '2026-12-10'),
    ).toEqual({ kind: 'interval', every: 2, unit: 'week', startDate: '2026-12-10' });
  });
});
