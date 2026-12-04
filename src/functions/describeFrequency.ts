import type { Schedule } from '../data/schemas';

export type ScheduleFrequency = 'frequent' | 'monthly' | 'everyFewMonths' | 'once';

export const FREQUENCY_LABELS: Record<ScheduleFrequency, string> = {
  frequent: 'Weekly or more',
  monthly: 'Monthly',
  everyFewMonths: 'Every few months or yearly',
  once: 'One time',
};

/** Groups a schedule into a plain "how often" bucket for filtering. */
export function describeFrequency(schedule: Schedule): ScheduleFrequency {
  switch (schedule.kind) {
    case 'interval': {
      const days = schedule.unit === 'week' ? schedule.every * 7 : schedule.every;
      return days <= 14 ? 'frequent' : 'monthly';
    }
    case 'monthlyOnDay':
    case 'monthlyOnWeekday':
      return 'monthly';
    case 'everyFewMonths':
      return 'everyFewMonths';
    case 'once':
      return 'once';
  }
}
