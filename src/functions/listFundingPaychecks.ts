import { comparePlainDates, type PlainDate } from './plainDate';

interface FundingPeriod {
  id: string;
  startDate: PlainDate;
  endDate: PlainDate;
  deleted: boolean;
}

/**
 * Paychecks a mini budget can take money from.
 * With an end date: those starting by then, newest first.
 * With no end date: the current paycheck first, then upcoming ones.
 */
export function listFundingPaychecks<Period extends FundingPeriod>(
  periods: readonly Period[],
  endDate: PlainDate | null,
  today: PlainDate,
  limit: number,
): Period[] {
  const live = periods.filter((period) => !period.deleted);
  const list =
    endDate === null
      ? live
          .filter((period) => comparePlainDates(period.endDate, today) >= 0)
          .sort((a, b) => comparePlainDates(a.startDate, b.startDate))
      : live
          .filter((period) => comparePlainDates(period.startDate, endDate) <= 0)
          .sort((a, b) => comparePlainDates(b.startDate, a.startDate));
  return list.slice(0, limit);
}
