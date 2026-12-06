import { latestSafePayDate } from './latestSafePayDate';
import type { PlainDate } from './plainDate';

export interface OverdueItem<Row> {
  occurrence: Row;
  /** The last day it can be paid without a late fee. */
  payBy: PlainDate;
  /** True once even the grace period has passed. */
  isPastGrace: boolean;
}

/** Unpaid bills past their due date, oldest first, with how late they are. */
export function listOverdue<
  Row extends { itemId: string; dueDate: PlainDate; isPaid: boolean; plannedPayoff?: boolean },
>(
  occurrences: readonly Row[],
  today: PlainDate,
  graceDaysByItemId: Readonly<Record<string, number>>,
): OverdueItem<Row>[] {
  return occurrences
    .filter((row) => !row.isPaid && !row.plannedPayoff && row.dueDate < today)
    .sort((first, second) => first.dueDate.localeCompare(second.dueDate))
    .map((occurrence) => {
      const payBy = latestSafePayDate(
        occurrence.dueDate,
        graceDaysByItemId[occurrence.itemId] ?? 0,
      );
      return { occurrence, payBy, isPastGrace: payBy < today };
    });
}
