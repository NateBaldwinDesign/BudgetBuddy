import { useState } from 'react';
import {
  filterScheduledItems,
  isNarrowed,
  NO_SCHEDULED_ITEM_FILTERS,
  type ScheduledItemFilters,
} from '../../functions/filterScheduledItems';

type Row = Parameters<typeof filterScheduledItems>[0][number];

/** Search and filter state for a list of bills or debts. Starts fresh on every visit. */
export function useScheduledItemFinder<Item extends Row>(
  items: readonly Item[],
  categories: readonly { id: string; name: string }[],
) {
  const [filters, setFilters] = useState<ScheduledItemFilters>(NO_SCHEDULED_ITEM_FILTERS);
  const categoryName = (id: string) => categories.find((category) => category.id === id)?.name;
  return {
    filters,
    change: (changes: Partial<ScheduledItemFilters>) => setFilters({ ...filters, ...changes }),
    clear: () => setFilters(NO_SCHEDULED_ITEM_FILTERS),
    isNarrowed: isNarrowed(filters),
    shown: filterScheduledItems(items, filters, categoryName),
    totalCount: items.length,
    usedCategories: categories.filter((category) =>
      items.some((item) => item.categoryId === category.id),
    ),
  };
}

export type ScheduledItemFinderState = ReturnType<typeof useScheduledItemFinder>;
