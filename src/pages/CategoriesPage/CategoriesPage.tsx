import { useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { BottomSheet } from '../../components/BottomSheet';
import { Button } from '../../components/Button';
import { EmptyState } from '../../components/EmptyState';
import { archiveUnusedCategories } from '../../data/stores/categoryActions';
import {
  useAllowancesStore,
  useBillOccurrencesStore,
  useBillsStore,
  useCategories,
  useCategoriesStore,
  useDebtsStore,
} from '../../data/stores/entityStores';
import { createId } from '../../functions/createId';
import { listUnusedCategories } from '../../functions/listUnusedCategories';
import { listUsedCategoryIds } from '../../functions/listUsedCategoryIds';
import { matchesSearch } from '../../functions/matchesSearch';
import { CategoryManager } from '../../patterns/CategoryManager';
import { ListFinder } from '../../patterns/ListFinder';
import './CategoriesPage.css';

const allRows = <Row,>(byId: Record<string, Row>) => Object.values(byId);

function useUsedCategoryIds(): { used: Set<string>; usedByBills: Set<string> } {
  const bills = useBillsStore(useShallow((state) => allRows(state.byId)));
  const debts = useDebtsStore(useShallow((state) => allRows(state.byId)));
  const occurrences = useBillOccurrencesStore(useShallow((state) => allRows(state.byId)));
  const allowances = useAllowancesStore(useShallow((state) => allRows(state.byId)));
  return useMemo(
    () => ({
      used: listUsedCategoryIds(bills, debts, occurrences, allowances),
      usedByBills: listUsedCategoryIds(bills),
    }),
    [bills, debts, occurrences, allowances],
  );
}

/** Categories: labels that group bills (e.g. "Car" or "Utilities"). */
export function CategoriesPage() {
  const categories = useCategories();
  const { used: usedCategoryIds, usedByBills } = useUsedCategoryIds();
  const { save, remove } = useCategoriesStore.getState();
  const [search, setSearch] = useState('');
  const isNarrowed = search.trim() !== '';
  const visible = categories.filter((category) => matchesSearch(search, [category.name]));
  const unused = listUnusedCategories(categories, usedByBills);
  const [isConfirming, setIsConfirming] = useState(false);
  const unusedCount = `${unused.length} ${unused.length === 1 ? 'category' : 'categories'}`;

  return (
    <>
      <h1>Categories</h1>
      <p className="categories-page__hint">
        Labels that group your bills, like “Car” or “Utilities”. To set how much you spend each
        paycheck, use Allowances.
      </p>
      {unused.length > 0 && (
        <div className="categories-page__cleanup">
          <Button onPress={() => setIsConfirming(true)}>Archive unused categories</Button>
        </div>
      )}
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
      <BottomSheet
        title="Archive unused categories?"
        isOpen={isConfirming}
        onOpenChange={setIsConfirming}
        footer={
          <>
            <Button onPress={() => setIsConfirming(false)}>Cancel</Button>
            <Button
              variant="primary"
              onPress={() => {
                void archiveUnusedCategories();
                setIsConfirming(false);
              }}
            >
              {`Archive ${unusedCount}`}
            </Button>
          </>
        }
      >
        <p>
          No bill uses {unused.length === 1 ? 'this one' : 'these'}:{' '}
          {unused.map((category) => category.name).join(', ')}. You can restore them any time from
          Archived categories.
        </p>
      </BottomSheet>
    </>
  );
}

export default CategoriesPage;
