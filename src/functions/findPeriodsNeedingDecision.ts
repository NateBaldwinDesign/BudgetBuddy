import type { PlainDate } from './plainDate';

interface DecidablePeriod {
  startDate: PlainDate;
  endDate: PlainDate;
  leftoverChoice: string | null;
  deleted: boolean;
}

/** Pay periods that are over but we haven't said what to do with their leftover money, oldest first. */
export function findPeriodsNeedingDecision<Period extends DecidablePeriod>(
  periods: readonly Period[],
  today: PlainDate,
): Period[] {
  return periods
    .filter((period) => !period.deleted && period.leftoverChoice === null && period.endDate < today)
    .sort((first, second) => first.startDate.localeCompare(second.startDate));
}
