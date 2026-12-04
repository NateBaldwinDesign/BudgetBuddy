import { latestSafePayDate } from './latestSafePayDate';
import type { PlainDate } from './plainDate';

interface PeriodRange {
  id: string;
  startDate: PlainDate;
  endDate: PlainDate;
}

export interface MoveTarget<Period extends PeriodRange = PeriodRange> {
  period: Period;
  /** The paycheck starts after the due date plus grace days. */
  isLate: boolean;
}

export interface MoveTargets<Period extends PeriodRange = PeriodRange> {
  previous: MoveTarget<Period> | null;
  next: MoveTarget<Period> | null;
}

/** The paychecks just before and just after the one a bill is in, and whether each would pay it late. */
export function listMoveTargets<Period extends PeriodRange>(
  occurrence: { periodId: string; dueDate: PlainDate },
  graceDays: number,
  periods: readonly Period[],
): MoveTargets<Period> {
  const sorted = [...periods].sort((a, b) => a.startDate.localeCompare(b.startDate));
  const index = sorted.findIndex((period) => period.id === occurrence.periodId);
  if (index === -1) return { previous: null, next: null };
  const payBy = latestSafePayDate(occurrence.dueDate, graceDays);
  const target = (period: Period | undefined): MoveTarget<Period> | null =>
    period ? { period, isLate: period.startDate > payBy } : null;
  return { previous: target(sorted[index - 1]), next: target(sorted[index + 1]) };
}
