import { differenceInCalendarDays } from 'date-fns';
import { payPeriodId, type PeriodDates } from './generatePayPeriods';
import { addDays, fromPlainDate, type PlainDate } from './plainDate';

/** The `count` pay periods just before the one starting on `earliestStart`, newest first. */
export function listPastPeriodDates(
  earliestStart: PlainDate,
  lengthDays: number,
  count: number,
): PeriodDates[] {
  const periods: PeriodDates[] = [];
  let endDate = addDays(earliestStart, -1);
  for (let index = 0; index < count; index += 1) {
    const startDate = addDays(endDate, 1 - lengthDays);
    periods.push({ id: payPeriodId(startDate), startDate, endDate });
    endDate = addDays(startDate, -1);
  }
  return periods;
}

const daysApart = (a: PlainDate, b: PlainDate) =>
  Math.abs(differenceInCalendarDays(fromPlainDate(a), fromPlainDate(b)));

/** The pay period whose start is closest to a date (e.g. the payday in an old tab's title). */
export function nearestPeriod<Period extends PeriodDates>(
  date: PlainDate | null,
  periods: readonly Period[],
): Period | null {
  if (!date) return null;
  return periods.reduce<Period | null>(
    (best, period) =>
      !best || daysApart(period.startDate, date) < daysApart(best.startDate, date) ? period : best,
    null,
  );
}
