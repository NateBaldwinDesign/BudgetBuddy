import { useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { EmptyState } from '../../components/EmptyState';
import {
  useAllowancesStore,
  useBillOccurrencesStore,
  useBillsStore,
  useCategories,
  useCategoriesStore,
  useDebtsStore,
} from '../../data/stores/entityStores';
import { createId } from '../../functions/createId';
import { listUsedCategoryIds } from '../../functions/listUsedCategoryIds';
import { matchesSearch } from '../../functions/matchesSearch';
import { CategoryManager } from '../../patterns/CategoryManager';
import { ListFinder } from '../../patterns/ListFinder';
import './CategoriesPage.css';

const allRows = <Row,>(byId: Record<string, Row>) => Object.values(byId);

function useUsedCategoryIds(): Set<string> {
  const bills = useBillsStore(useShallow((state) => allRows(state.byId)));
  const debts = useDebtsStore(useShallow((state) => allRows(state.byId)));
  const occurrences = useBillOccurrencesStore(useShallow((state) => allRows(state.byId)));
  const allowances = useAllowancesStore(useShallow((state) => allRows(state.byId)));
  return useMemo(
    () => listUsedCategoryIds(bills, debts, occurrences, allowances),
    [bills, debts, occurrences, allowances],
  );
}

/** Categories: labels that group bills, debts, and allowances (e.g. "Car" or "Credit cards"). */
export function CategoriesPage() {
  const categories = useCategories();
  const usedCategoryIds = useUsedCategoryIds();
  const { save, remove } = useCategoriesStore.getState();
  const [search, setSearch] = useState('');
  const isNarrowed = search.trim() !== '';
  const visible = categories.filter((category) => matchesSearch(search, [category.name]));

  return (
    <>
      <h1>Categories</h1>
      <p className="categories-page__hint">
        Labels that group bills, debts, and allowances, like “Car” or “Credit cards”. To set how
        much you spend each paycheck, use Allowances.
      </p>
      <ListFinder
        searchLabel="Search categories"
        placeholder="Search categories"
        search={search}
        onSearchChange={setSearch}
        shownCount={visible.length}
        totalCount={categories.length}
        isNarrowed={isNarrowed}
        onClear={() => setSearch('')}
      />
      <CategoryManager
        categories={categories}
        visibleIds={isNarrowed ? new Set(visible.map((category) => category.id)) : undefined}
        emptyState={<EmptyState title="No categories match" message="Try a different search." />}
        usedCategoryIds={usedCategoryIds}
        onAdd={(name) => void save({ id: createId(), name, archived: false })}
        onRename={(category, name) => void save({ ...category, name })}
        onSetArchived={(category, archived) => void save({ ...category, archived })}
        onRemove={(category) => void remove(category.id)}
      />
    </>
  );
}

export default CategoriesPage;
