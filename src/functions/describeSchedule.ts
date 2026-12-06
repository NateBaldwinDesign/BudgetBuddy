import { format } from 'date-fns';
import type { Schedule } from '../data/schemas';
import { fromPlainDate } from './plainDate';

const WEEKDAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];
const WEEK_NAMES: Record<number, string> = {
  1: 'first',
  2: 'second',
  3: 'third',
  4: 'fourth',
  [-1]: 'last',
};

function ordinal(day: number): string {
  const lastTwo = day % 100;
  if (lastTwo >= 11 && lastTwo <= 13) return `${day}th`;
  const suffix = { 1: 'st', 2: 'nd', 3: 'rd' }[day % 10] ?? 'th';
  return `${day}${suffix}`;
}

const longDate = (date: string) => format(fromPlainDate(date), 'MMM d, yyyy');

/** A short plain-English description, e.g. "Monthly on the 5th". */
export function describeSchedule(schedule: Schedule): string {
  switch (schedule.kind) {
    case 'interval': {
      const unit = schedule.unit === 'week' ? 'week' : 'day';
      return schedule.every === 1 ? `Every ${unit}` : `Every ${schedule.every} ${unit}s`;
    }
    case 'monthlyOnDay':
      return `Monthly on the ${ordinal(schedule.day)}${schedule.day > 28 ? ' (or last day)' : ''}`;
    case 'monthlyOnWeekday':
      return `Monthly on the ${WEEK_NAMES[schedule.week] ?? ''} ${WEEKDAY_NAMES[schedule.weekday] ?? ''}`;
    case 'everyFewMonths':
      if (schedule.months === 12)
        return `Yearly on ${format(fromPlainDate(schedule.startDate), 'MMM d')}`;
      if (schedule.months === 3) return `Quarterly from ${longDate(schedule.startDate)}`;
      if (schedule.months === 6) return `Twice a year from ${longDate(schedule.startDate)}`;
      if (schedule.months === 1) return `Every month from ${longDate(schedule.startDate)}`;
      return `Every ${schedule.months} months from ${longDate(schedule.startDate)}`;
    case 'once':
      return `One time on ${longDate(schedule.date)}`;
  }
}
