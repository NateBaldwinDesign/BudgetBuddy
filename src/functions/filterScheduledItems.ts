import type { Bill } from '../data/schemas';
import { describeFrequency, type ScheduleFrequency } from './describeFrequency';
import { matchesSearch } from './matchesSearch';

export type ScheduledItemKind = 'bill' | 'plannedExpense' | 'debt';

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

type FilterFields = Pick<Bill, 'name' | 'categoryId' | 'autoPay' | 'schedule' | 'notes'>;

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
  kindOf: (row: Row) => ScheduledItemKind,
  categoryName: (categoryId: string) => string | undefined,
): Row[] {
  return rows.filter(
    (row) =>
      (filters.kind === 'all' || kindOf(row) === filters.kind) &&
      (filters.categoryId === 'all' || row.categoryId === filters.categoryId) &&
      (filters.payMethod === 'all' || row.autoPay === (filters.payMethod === 'autoPay')) &&
      (filters.frequency === 'all' || describeFrequency(row.schedule) === filters.frequency) &&
      matchesSearch(filters.search, [row.name, categoryName(row.categoryId), row.notes]),
  );
}
