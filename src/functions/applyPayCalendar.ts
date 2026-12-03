import { payPeriodId, type PeriodDates } from './generatePayPeriods';
import { addDays, type PlainDate } from './plainDate';

export interface PayCalendarChanges {
  /** New or changed periods to save. */
  save: PeriodDates[];
  /** Future periods the calendar replaces. */
  remove: PeriodDates[];
  /** Pasted dates on or before today, which are left alone. */
  skippedDates: PlainDate[];
}

/**
 * Replaces future paydays with the pasted calendar. Past and current periods stay; the current
 * period now ends the day before the first new payday.
 */
export function applyPayCalendar(
  periods: readonly PeriodDates[],
  dates: readonly PlainDate[],
  today: PlainDate,
  lengthDays = 14,
): PayCalendarChanges {
  const futureDates = [...new Set(dates)].filter((date) => date > today).sort();
  const skippedDates = dates.filter((date) => date <= today);
  const firstNew = futureDates[0];
  if (!firstNew) return { save: [], remove: [], skippedDates };

  const kept = periods.filter((period) => period.startDate <= today);
  const replaced = periods.filter((period) => period.startDate > today);
  const idForDate = (date: PlainDate) =>
    replaced.find((period) => period.startDate === date)?.id ?? payPeriodId(date);

  const save: PeriodDates[] = futureDates.map((startDate, index) => {
    const next = futureDates[index + 1];
    return {
      id: idForDate(startDate),
      startDate,
      endDate: next ? addDays(next, -1) : addDays(startDate, lengthDays - 1),
    };
  });
  const current = kept.reduce<PeriodDates | null>(
    (latest, period) => (!latest || period.startDate > latest.startDate ? period : latest),
    null,
  );
  if (current) save.unshift({ ...current, endDate: addDays(firstNew, -1) });

  const savedIds = new Set(save.map((period) => period.id));
  return { save, remove: replaced.filter((period) => !savedIds.has(period.id)), skippedDates };
}
