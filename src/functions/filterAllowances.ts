import type { Allowance } from '../data/schemas';
import { matchesSearch } from './matchesSearch';

export interface AllowanceFilters {
  search: string;
  usualAmount: 'set' | 'notSet' | 'all';
  /** Flexible = fun money trimmed first when a paycheck runs short; must-have = everything else. */
  flexibility: 'flexible' | 'mustHave' | 'all';
}

export const NO_ALLOWANCE_FILTERS: AllowanceFilters = {
  search: '',
  usualAmount: 'all',
  flexibility: 'all',
};

export const isAllowanceListNarrowed = (filters: AllowanceFilters) =>
  filters.search.trim() !== '' || filters.usualAmount !== 'all' || filters.flexibility !== 'all';

/** The allowances that match the search box (name or category), the usual-amount filter, and the flexible filter. */
export function filterAllowances<
  Row extends Pick<Allowance, 'id' | 'name' | 'flexible' | 'categoryId'>,
>(
  allowances: readonly Row[],
  filters: AllowanceFilters,
  usualAmounts: ReadonlyMap<string, number>,
  categoryNameById: Readonly<Record<string, string>> = {},
): Row[] {
  return allowances.filter(
    (allowance) =>
      (filters.usualAmount === 'all' ||
        usualAmounts.has(allowance.id) === (filters.usualAmount === 'set')) &&
      (filters.flexibility === 'all' ||
        allowance.flexible === (filters.flexibility === 'flexible')) &&
      matchesSearch(filters.search, [
        allowance.name,
        allowance.categoryId ? (categoryNameById[allowance.categoryId] ?? '') : '',
      ]),
  );
}
