import type { Schedule } from '../data/schemas';
import { fromPlainDate, type PlainDate } from './plainDate';

export const SCHEDULE_CHOICES = [
  { value: 'weeks', label: 'Every few weeks' },
  { value: 'days', label: 'Every few days' },
  { value: 'monthlyOnDay', label: 'Monthly on a date' },
  { value: 'monthlyOnWeekday', label: 'Monthly on a weekday' },
  { value: 'months', label: 'Every few months' },
  { value: 'quarterly', label: 'Quarterly' },
  { value: 'twiceAYear', label: 'Twice a year' },
  { value: 'yearly', label: 'Yearly' },
  { value: 'once', label: 'One time' },
] as const;
export type ScheduleChoice = (typeof SCHEDULE_CHOICES)[number]['value'];

const MONTHS_BY_CHOICE = { months: 2, quarterly: 3, twiceAYear: 6, yearly: 12 } as const;

/** Which picker option a saved schedule belongs to. */
export function getScheduleChoice(schedule: Schedule): ScheduleChoice {
  switch (schedule.kind) {
    case 'interval':
      return schedule.unit === 'week' ? 'weeks' : 'days';
    case 'everyFewMonths':
      if (schedule.months === 3) return 'quarterly';
      if (schedule.months === 6) return 'twiceAYear';
      if (schedule.months === 12) return 'yearly';
      return 'months';
    default:
      return schedule.kind;
  }
}

/** The first date of a schedule, if it has one, so switching kinds keeps it. */
function getStartDate(schedule: Schedule): PlainDate | undefined {
  if (schedule.kind === 'once') return schedule.date;
  return schedule.startDate;
}

/** A sensible schedule for a newly picked option, keeping the current start date when possible. */
export function createScheduleForChoice(
  choice: ScheduleChoice,
  current: Schedule,
  fallbackDate: PlainDate,
): Schedule {
  const startDate = getStartDate(current) ?? fallbackDate;
  const date = fromPlainDate(startDate);
  switch (choice) {
    case 'weeks':
      return { kind: 'interval', every: 2, unit: 'week', startDate };
    case 'days':
      return { kind: 'interval', every: 30, unit: 'day', startDate };
    case 'monthlyOnDay':
      return { kind: 'monthlyOnDay', day: date.getDate() };
    case 'monthlyOnWeekday': {
      const week = Math.min(4, Math.ceil(date.getDate() / 7)) as 1 | 2 | 3 | 4;
      return { kind: 'monthlyOnWeekday', weekday: date.getDay(), week };
    }
    case 'once':
      return { kind: 'once', date: startDate };
    default:
      return { kind: 'everyFewMonths', months: MONTHS_BY_CHOICE[choice], startDate };
  }
}
