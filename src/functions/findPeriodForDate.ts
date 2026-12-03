import type { PlainDate } from './plainDate';

interface PeriodRange {
  startDate: PlainDate;
  endDate: PlainDate;
}

/** Finds the pay period whose start–end range (inclusive) contains the date. */
export function findPeriodForDate<Period extends PeriodRange>(
  date: PlainDate,
  periods: readonly Period[],
): Period | undefined {
  return periods.find((period) => period.startDate <= date && date <= period.endDate);
}
