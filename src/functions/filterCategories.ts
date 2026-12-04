import type { Category } from '../data/schemas';
import { matchesSearch } from './matchesSearch';

export interface CategoryFilters {
  search: string;
  usualAmount: 'set' | 'notSet' | 'all';
  /** Flexible = fun money trimmed first when a paycheck runs short; must-have = everything else. */
  flexibility: 'flexible' | 'mustHave' | 'all';
}

export const NO_CATEGORY_FILTERS: CategoryFilters = {
  search: '',
  usualAmount: 'all',
  flexibility: 'all',
};

export const isCategoryListNarrowed = (filters: CategoryFilters) =>
  filters.search.trim() !== '' || filters.usualAmount !== 'all' || filters.flexibility !== 'all';

/** The categories that match the search box, the usual-amount filter, and the flexible filter. */
export function filterCategories<Row extends Pick<Category, 'id' | 'name' | 'flexible'>>(
  categories: readonly Row[],
  filters: CategoryFilters,
  usualAmounts: ReadonlyMap<string, number>,
): Row[] {
  return categories.filter(
    (category) =>
      (filters.usualAmount === 'all' ||
        usualAmounts.has(category.id) === (filters.usualAmount === 'set')) &&
      (filters.flexibility === 'all' ||
        category.flexible === (filters.flexibility === 'flexible')) &&
      matchesSearch(filters.search, [category.name]),
  );
}
