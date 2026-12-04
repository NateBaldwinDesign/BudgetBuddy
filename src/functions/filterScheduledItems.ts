import type { Bill } from '../data/schemas';
import { describeFrequency, type ScheduleFrequency } from './describeFrequency';
import { matchesSearch } from './matchesSearch';

/** Only bills have a type; debts leave the Type filter at "all". */
export type ScheduledItemKind = Bill['type'];

export interface ScheduledItemFilters {
  search: string;
  categoryId: string | 'all';
  kind: ScheduledItemKind | 'all';
  payMethod: 'autoPay' | 'manualPay' | 'all';
  frequency: ScheduleFrequency | 'all';
}

export const NO_SCHEDULED_ITEM_FILTERS: ScheduledItemFilters = {
  search: '',
  categoryId: 'all',
  kind: 'all',
  payMethod: 'all',
  frequency: 'all',
};

type FilterFields = Pick<Bill, 'name' | 'categoryId' | 'autoPay' | 'schedule' | 'notes'> & {
  type?: ScheduledItemKind;
};

/** True when any filter or the search narrows the list. */
export const isNarrowed = (filters: ScheduledItemFilters) =>
  filters.search.trim() !== '' ||
  filters.categoryId !== 'all' ||
  filters.kind !== 'all' ||
  filters.payMethod !== 'all' ||
  filters.frequency !== 'all';

/** The bills or debts that match the search box and every chosen filter. */
export function filterScheduledItems<Row extends FilterFields>(
  rows: readonly Row[],
  filters: ScheduledItemFilters,
  categoryName: (categoryId: string) => string | undefined,
): Row[] {
  return rows.filter(
    (row) =>
      (filters.kind === 'all' || row.type === filters.kind) &&
      (filters.categoryId === 'all' || row.categoryId === filters.categoryId) &&
      (filters.payMethod === 'all' || row.autoPay === (filters.payMethod === 'autoPay')) &&
      (filters.frequency === 'all' || describeFrequency(row.schedule) === filters.frequency) &&
      matchesSearch(filters.search, [row.name, categoryName(row.categoryId), row.notes]),
  );
}
