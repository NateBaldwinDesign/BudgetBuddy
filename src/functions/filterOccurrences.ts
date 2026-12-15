import type { BillOccurrence } from '../data/schemas';
import { matchesSearch } from './matchesSearch';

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

export interface OccurrenceSearch {
  search: string;
  categoryId: string | 'all';
}

export const NO_OCCURRENCE_SEARCH: OccurrenceSearch = { search: '', categoryId: 'all' };

/** The bills that match the search box (name, category, or note) and the chosen category. */
export function narrowOccurrences<
  Row extends Pick<BillOccurrence, 'name' | 'categoryId' | 'notes'>,
>(
  occurrences: readonly Row[],
  { search, categoryId }: OccurrenceSearch,
  categoryName: (categoryId: string) => string | undefined,
): Row[] {
  return occurrences.filter(
    (occurrence) =>
      (categoryId === 'all' || occurrence.categoryId === categoryId) &&
      matchesSearch(search, [
        occurrence.name,
        categoryName(occurrence.categoryId),
        occurrence.notes,
      ]),
  );
}
