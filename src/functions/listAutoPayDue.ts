import type { BillOccurrence } from '../data/schemas';
import type { PlainDate } from './plainDate';

/** Who marked a bill paid when auto-pay did it. */
export const PAID_BY_AUTO = 'auto';
/** Set when someone un-marks a paid bill, so auto-pay doesn't mark it paid again. */
export const PAID_BY_UNDONE = 'undone';

type AutoPayFields = Pick<BillOccurrence, 'itemId' | 'dueDate' | 'isPaid' | 'paidBy' | 'deleted'> &
  Partial<Pick<BillOccurrence, 'plannedPayoff'>>;

/** Auto-pay bills due by today that aren't paid, un-marked, or planned to be paid off. */
export function listAutoPayDue<Row extends AutoPayFields>(
  occurrences: readonly Row[],
  autoPayItemIds: ReadonlySet<string>,
  today: PlainDate,
): Row[] {
  return occurrences.filter(
    (occurrence) =>
      !occurrence.deleted &&
      !occurrence.isPaid &&
      !occurrence.plannedPayoff &&
      occurrence.paidBy === null &&
      occurrence.dueDate <= today &&
      autoPayItemIds.has(occurrence.itemId),
  );
}
