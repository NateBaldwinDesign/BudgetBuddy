import type { Category } from '../data/schemas';
import { matchesSearch } from './matchesSearch';

export interface CategoryFilters {
  search: string;
  usualAmount: 'set' | 'notSet' | 'all';
}

export const NO_CATEGORY_FILTERS: CategoryFilters = { search: '', usualAmount: 'all' };

export const isCategoryListNarrowed = (filters: CategoryFilters) =>
  filters.search.trim() !== '' || filters.usualAmount !== 'all';

/** The categories that match the search box and the usual-amount filter. */
export function filterCategories<Row extends Pick<Category, 'id' | 'name'>>(
  categories: readonly Row[],
  filters: CategoryFilters,
  usualAmounts: ReadonlyMap<string, number>,
): Row[] {
  return categories.filter(
    (category) =>
      (filters.usualAmount === 'all' ||
        usualAmounts.has(category.id) === (filters.usualAmount === 'set')) &&
      matchesSearch(filters.search, [category.name]),
  );
}
