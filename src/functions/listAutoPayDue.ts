import type { BillOccurrence } from '../data/schemas';
import type { PlainDate } from './plainDate';

/** Who marked a bill paid when auto-pay did it. */
export const PAID_BY_AUTO = 'auto';
/** Set when someone un-marks a paid bill, so auto-pay doesn't mark it paid again. */
export const PAID_BY_UNDONE = 'undone';

type AutoPayFields = Pick<BillOccurrence, 'itemId' | 'dueDate' | 'isPaid' | 'paidBy' | 'deleted'>;

/** Auto-pay bills that are due by today and haven't been marked paid (or un-marked) yet. */
export function listAutoPayDue<Row extends AutoPayFields>(
  occurrences: readonly Row[],
  autoPayItemIds: ReadonlySet<string>,
  today: PlainDate,
): Row[] {
  return occurrences.filter(
    (occurrence) =>
      !occurrence.deleted &&
      !occurrence.isPaid &&
      occurrence.paidBy === null &&
      occurrence.dueDate <= today &&
      autoPayItemIds.has(occurrence.itemId),
  );
}
