import { payPeriodId, type PeriodDates } from './generatePayPeriods';
import { addDays, isPlainDate, type PlainDate } from './plainDate';

export interface PayCalendarChanges {
  /** New or changed periods to save. */
  save: PeriodDates[];
  /** Unused future periods in the selected year that the calendar replaces. */
  remove: PeriodDates[];
  /** Pasted dates on or before today, which are left alone. */
  skippedDates: PlainDate[];
  problems: string[];
}

/** Plans one year's calendar without changing current periods or dates outside that year. */
export function applyPayCalendar(
  periods: readonly PeriodDates[],
  dates: readonly PlainDate[],
  today: PlainDate,
  year: number,
  lengthDays = 14,
): PayCalendarChanges {
  const blocked = (message: string): PayCalendarChanges => ({
    save: [],
    remove: [],
    skippedDates: [],
    problems: [message],
  });
  if (!Number.isInteger(year) || year < Number(today.slice(0, 4)) || year > 9998)
    return blocked('Choose this year or a future year.');
  if (!Number.isInteger(lengthDays) || lengthDays < 1)
    return blocked('Check the usual number of days in a pay period before importing.');
  if (dates.some((date) => !isPlainDate(date) || Number(date.slice(0, 4)) !== year))
    return blocked(`Every payday must be a real date in ${year}. Nothing has changed.`);

  const futureDates = [...new Set(dates)].filter((date) => date > today).sort();
  const skippedDates = dates.filter((date) => date <= today);
  if (futureDates.length === 0) return blocked('Add at least one upcoming payday to review.');

  const isInYear = (period: PeriodDates) => Number(period.startDate.slice(0, 4)) === year;
  const replaced = periods.filter((period) => period.startDate > today && isInYear(period));
  const replacedIds = new Set(replaced.map((period) => period.id));
  const kept = periods.filter((period) => !replacedIds.has(period.id));
  const proposed = futureDates.map((startDate) => {
    const previous = replaced.find((period) => period.startDate === startDate);
    return {
      id: previous?.id ?? payPeriodId(startDate),
      startDate,
      endDate: previous?.endDate ?? addDays(startDate, lengthDays - 1),
    };
  });
  const ordered = [...kept, ...proposed].sort((a, b) => a.startDate.localeCompare(b.startDate));
  const proposedIds = new Set(proposed.map((period) => period.id));
  const save: PeriodDates[] = [];

  for (const [index, period] of ordered.entries()) {
    const next = ordered[index + 1];
    const endDate = next ? addDays(next.startDate, -1) : period.endDate;
    if (!proposedIds.has(period.id)) {
      if (next && proposedIds.has(next.id) && endDate !== period.endDate) {
        return blocked(
          period.startDate <= today
            ? `These dates would change the current or a past paycheck (${period.startDate}). Nothing has changed.`
            : `These dates would change the paycheck starting ${period.startDate}, outside ${year}. Check the first payday or edit that paycheck separately. Nothing has changed.`,
        );
      }
      continue;
    }
    const previous = periods.find((existing) => existing.id === period.id);
    if (!previous || previous.startDate !== period.startDate || previous.endDate !== endDate)
      save.push({ ...period, endDate });
  }

  return {
    save,
    remove: replaced.filter((period) => !proposedIds.has(period.id)),
    skippedDates,
    problems: [],
  };
}
