import { formatShortDate } from './formatShortDate';
import type { PeriodDates } from './generatePayPeriods';
import { addDays, type PlainDate } from './plainDate';

const shortDate = formatShortDate;

/**
 * Moves one payday. The period before it ends the day before the new date.
 * Returns the periods that changed, or a message explaining why the date can't be used.
 */
export function movePaycheckDate(
  periods: readonly PeriodDates[],
  periodId: string,
  newDate: PlainDate,
  lengthDays = 14,
): { changed: PeriodDates[] } | { error: string } {
  const sorted = [...periods].sort((a, b) => a.startDate.localeCompare(b.startDate));
  const index = sorted.findIndex((period) => period.id === periodId);
  const period = sorted[index];
  if (!period) return { error: 'That paycheck could not be found.' };
  const previous = sorted[index - 1];
  const next = sorted[index + 1];
  if (previous && newDate <= previous.startDate) {
    return { error: `Pick a date after the ${shortDate(previous.startDate)} paycheck.` };
  }
  if (next && newDate >= next.startDate) {
    return { error: `Pick a date before the ${shortDate(next.startDate)} paycheck.` };
  }
  const endDate = next ? period.endDate : addDays(newDate, lengthDays - 1);
  const changed = [{ ...period, startDate: newDate, endDate }];
  if (previous) changed.push({ ...previous, endDate: addDays(newDate, -1) });
  return { changed };
}
