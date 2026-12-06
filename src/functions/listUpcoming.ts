import { addDays, type PlainDate } from './plainDate';

/** Unpaid bills due from today through the next few days, soonest first. */
export function listUpcoming<
  Row extends { dueDate: PlainDate; isPaid: boolean; plannedPayoff?: boolean },
>(occurrences: readonly Row[], today: PlainDate, days: number): Row[] {
  const last = addDays(today, days);
  return occurrences
    .filter(
      (row) => !row.isPaid && !row.plannedPayoff && row.dueDate >= today && row.dueDate <= last,
    )
    .sort((first, second) => first.dueDate.localeCompare(second.dueDate));
}
