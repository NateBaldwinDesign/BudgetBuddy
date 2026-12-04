import { latestSafePayDate } from './latestSafePayDate';
import type { PlainDate } from './plainDate';

interface PeriodRange {
  id: string;
  startDate: PlainDate;
  endDate: PlainDate;
}

export interface AllowedPeriodOptions {
  today: PlainDate;
  /** How many paychecks early a bill may be paid. */
  windowSize: number;
}

/**
 * The pay periods a bill may be paid from: not ended yet, starting on or before its due date
 * plus grace days, and no more than `windowSize` paychecks before the one holding its due date.
 */
export function listAllowedPeriods(
  bill: { dueDate: PlainDate; graceDays: number },
  periods: readonly PeriodRange[],
  { today, windowSize }: AllowedPeriodOptions,
): string[] {
  const sorted = [...periods].sort((a, b) => a.startDate.localeCompare(b.startDate));
  const payBy = latestSafePayDate(bill.dueDate, bill.graceDays);
  const dueIndex = sorted.reduce(
    (found, period, index) => (period.startDate <= bill.dueDate ? index : found),
    -1,
  );
  return sorted
    .filter(
      (period, index) =>
        period.endDate >= today && period.startDate <= payBy && index >= dueIndex - windowSize,
    )
    .map((period) => period.id);
}
