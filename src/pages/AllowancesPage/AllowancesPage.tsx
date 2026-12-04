import { useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { EmptyState } from '../../components/EmptyState';
import { FilterChips } from '../../components/FilterChips';
import {
  useBillOccurrencesStore,
  useBillsStore,
  useCategories,
  useCategoriesStore,
  useDebtsStore,
  usePurchasesStore,
  useSpendingLimitsStore,
} from '../../data/stores/entityStores';
import { saveDefaultLimit } from '../../data/stores/spendingActions';
import { createId } from '../../functions/createId';
import {
  filterCategories,
  isCategoryListNarrowed,
  NO_CATEGORY_FILTERS,
  type CategoryFilters,
} from '../../functions/filterCategories';
import { listUsedCategoryIds } from '../../functions/listUsedCategoryIds';
import { todayPlainDate } from '../../functions/plainDate';
import { CategoryManager } from '../../patterns/CategoryManager';
import { ListFinder } from '../../patterns/ListFinder';
import './AllowancesPage.css';

const allRows = <Row,>(byId: Record<string, Row>) => Object.values(byId);

function useUsedCategoryIds(): Set<string> {
  const bills = useBillsStore(useShallow((state) => allRows(state.byId)));
  const debts = useDebtsStore(useShallow((state) => allRows(state.byId)));
  const occurrences = useBillOccurrencesStore(useShallow((state) => allRows(state.byId)));
  const purchases = usePurchasesStore(useShallow((state) => allRows(state.byId)));
  const limits = useSpendingLimitsStore(useShallow((state) => allRows(state.byId)));
  return useMemo(
    () => listUsedCategoryIds(bills, debts, occurrences, purchases, limits),
    [bills, debts, occurrences, purchases, limits],
  );
}

function useUsualAmounts(): Map<string, number> {
  const limits = useSpendingLimitsStore(useShallow((state) => allRows(state.byId)));
  return useMemo(
    () =>
      new Map(
        limits
          .filter((limit) => !limit.deleted && limit.periodId === null)
          .map((limit) => [limit.categoryId, limit.amountCents]),
      ),
    [limits],
  );
}

/** Spending categories and how much we usually plan to spend on each per paycheck. */
export function AllowancesPage() {
  const categories = useCategories();
  const usedCategoryIds = useUsedCategoryIds();
  const usualAmounts = useUsualAmounts();
  const { save, remove } = useCategoriesStore.getState();
  const today = todayPlainDate();
  const [filters, setFilters] = useState<CategoryFilters>(NO_CATEGORY_FILTERS);
  const setFilter = (next: Partial<CategoryFilters>) => setFilters({ ...filters, ...next });
  const clearFilters = () => setFilters(NO_CATEGORY_FILTERS);
  const isNarrowed = isCategoryListNarrowed(filters);
  const visible = filterCategories(categories, filters, usualAmounts);

  const handleAdd = async (name: string, usualAmountCents?: number | null, flexible = false) => {
    const id = createId();
    await save({ id, name, flexible });
    if (usualAmountCents != null) await saveDefaultLimit(id, usualAmountCents, today);
  };

  return (
    <>
      <h1>Allowances</h1>
      <p className="allowances-page__hint">
        How much you plan to spend on each category every paycheck. Mark fun money as flexible so we
        can suggest trimming it when a paycheck runs short. To change just one paycheck, use the
        Spending tab on the Paycheck page.
      </p>
      <ListFinder
        searchLabel="Search categories"
        placeholder="Search categories"
        search={filters.search}
        onSearchChange={(search) => setFilter({ search })}
        shownCount={visible.length}
        totalCount={categories.length}
        isNarrowed={isNarrowed}
        onClear={clearFilters}
      >
        <FilterChips
          label="Usual amount"
          isLabelVisible
          collapseWhenNarrow
          value={filters.usualAmount}
          onChange={(usualAmount) => setFilter({ usualAmount })}
          options={[
            { id: 'all', label: 'All' },
            { id: 'set', label: 'Set' },
            { id: 'notSet', label: 'Not set' },
          ]}
        />
        <FilterChips
          label="Type"
          isLabelVisible
          collapseWhenNarrow
          value={filters.flexibility}
          onChange={(flexibility) => setFilter({ flexibility })}
          options={[
            { id: 'all', label: 'All' },
            { id: 'flexible', label: 'Flexible' },
            { id: 'mustHave', label: 'Must-have' },
          ]}
        />
      </ListFinder>
      <CategoryManager
        categories={categories}
        visibleIds={isNarrowed ? new Set(visible.map((category) => category.id)) : undefined}
        emptyState={
          <EmptyState
            title="No categories match"
            message="Try a different search, or clear the filters."
          />
        }
        usedCategoryIds={usedCategoryIds}
        usualAmounts={usualAmounts}
        onAdd={(name, usualAmountCents, flexible) =>
          void handleAdd(name, usualAmountCents, flexible)
        }
        onRename={(category, name) => void save({ ...category, name })}
        onSetArchived={(category, archived) => void save({ ...category, archived })}
        onRemove={(category) => void remove(category.id)}
        onSetFlexible={(category, flexible) => void save({ ...category, flexible })}
        onSetUsualAmount={(category, amountCents) =>
          void saveDefaultLimit(category.id, amountCents, today)
        }
      />
    </>
  );
}

export default AllowancesPage;
