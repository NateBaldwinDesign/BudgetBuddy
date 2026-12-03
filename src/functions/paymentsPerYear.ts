import type { Schedule } from '../data/schemas';

/** How many payments a schedule makes in a year (used to split APR into per-payment interest). */
export function paymentsPerYear(schedule: Schedule): number {
  switch (schedule.kind) {
    case 'interval':
      return schedule.unit === 'week' ? 52 / schedule.every : 365 / schedule.every;
    case 'everyFewMonths':
      return 12 / schedule.months;
    default:
      // Monthly schedules, and one-time payments (treated like a month of interest).
      return 12;
  }
}
