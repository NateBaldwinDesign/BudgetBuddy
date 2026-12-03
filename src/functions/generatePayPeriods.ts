import { differenceInCalendarDays } from 'date-fns';
import { addDays, fromPlainDate, type PlainDate } from './plainDate';

export interface PeriodDates {
  id: string;
  startDate: PlainDate;
  endDate: PlainDate;
}

export interface GeneratePayPeriodsOptions {
  /** Every period on the device, including deleted ones (their ids are never reused). */
  existing: readonly (PeriodDates & { deleted: boolean })[];
  anchorPayday: PlainDate;
  lengthDays: number;
  today: PlainDate;
  /** How far past today to fill in. About 6 months by default. */
  horizonDays?: number;
}

export const payPeriodId = (startDate: PlainDate) => `pay-${startDate}`;

/**
 * The pay periods still missing between now and the horizon. Ids come from the start date, so two
 * phones filling in the future at the same time make the same rows instead of duplicates.
 */
export function generatePayPeriods({
  existing,
  anchorPayday,
  lengthDays,
  today,
  horizonDays = 183,
}: GeneratePayPeriodsOptions): PeriodDates[] {
  const usedIds = new Set(existing.map((period) => period.id));
  const latest = existing
    .filter((period) => !period.deleted)
    .reduce<PeriodDates | null>(
      (last, period) => (!last || period.startDate > last.startDate ? period : last),
      null,
    );

  let startDate: PlainDate;
  if (latest) {
    startDate = addDays(latest.endDate, 1);
  } else {
    const daysSince = differenceInCalendarDays(fromPlainDate(today), fromPlainDate(anchorPayday));
    startDate =
      daysSince <= 0
        ? anchorPayday
        : addDays(anchorPayday, Math.floor(daysSince / lengthDays) * lengthDays);
  }

  const horizon = addDays(today, horizonDays);
  const periods: PeriodDates[] = [];
  while (startDate <= horizon) {
    const id = payPeriodId(startDate);
    const endDate = addDays(startDate, lengthDays - 1);
    if (!usedIds.has(id)) periods.push({ id, startDate, endDate });
    startDate = addDays(endDate, 1);
  }
  return periods;
}
