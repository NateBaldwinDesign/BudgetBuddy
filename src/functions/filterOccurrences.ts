import type { BillOccurrence } from '../data/schemas';

export type OccurrenceFilter = 'all' | 'unpaid' | 'paid' | 'autoPay' | 'manualPay';
export const OCCURRENCE_FILTERS: readonly OccurrenceFilter[] = [
  'all',
  'unpaid',
  'paid',
  'autoPay',
  'manualPay',
];

type FilterFields = Pick<BillOccurrence, 'itemId' | 'isPaid'>;

function matchesFilter(
  occurrence: FilterFields,
  filter: OccurrenceFilter,
  autoPayItemIds: ReadonlySet<string>,
): boolean {
  if (filter === 'unpaid') return !occurrence.isPaid;
  if (filter === 'paid') return occurrence.isPaid;
  if (filter === 'autoPay') return autoPayItemIds.has(occurrence.itemId);
  if (filter === 'manualPay') return !autoPayItemIds.has(occurrence.itemId);
  return true;
}

/** The bills that match a filter chip: all, unpaid, paid, auto-pay, or manual pay. */
export function filterOccurrences<Row extends FilterFields>(
  occurrences: readonly Row[],
  filter: OccurrenceFilter,
  autoPayItemIds: ReadonlySet<string>,
): Row[] {
  return occurrences.filter((occurrence) => matchesFilter(occurrence, filter, autoPayItemIds));
}

/** How many bills each filter chip would show. */
export function countOccurrencesByFilter(
  occurrences: readonly FilterFields[],
  autoPayItemIds: ReadonlySet<string>,
): Record<OccurrenceFilter, number> {
  const counts = { all: 0, unpaid: 0, paid: 0, autoPay: 0, manualPay: 0 };
  for (const filter of OCCURRENCE_FILTERS) {
    counts[filter] = filterOccurrences(occurrences, filter, autoPayItemIds).length;
  }
  return counts;
}
