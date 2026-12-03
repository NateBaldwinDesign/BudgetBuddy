import { useMemo } from 'react';
import { Link } from 'wouter';
import { useShallow } from 'zustand/react/shallow';
import {
  useBillOccurrencesStore,
  useBillsStore,
  useCategories,
  useCategoriesStore,
  useDebtsStore,
  usePurchasesStore,
  useSpendingLimitsStore,
} from '../../data/stores/entityStores';
import { createId } from '../../functions/createId';
import { listUsedCategoryIds } from '../../functions/listUsedCategoryIds';
import { CategoryManager } from '../../patterns/CategoryManager';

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

export function CategoriesPage() {
  const categories = useCategories();
  const usedCategoryIds = useUsedCategoryIds();
  const { save, remove } = useCategoriesStore.getState();

  return (
    <>
      <Link href="/more">← More</Link>
      <h1>Categories</h1>
      <CategoryManager
        categories={categories}
        usedCategoryIds={usedCategoryIds}
        onAdd={(name) => void save({ id: createId(), name })}
        onRename={(category, name) => void save({ ...category, name })}
        onSetArchived={(category, archived) => void save({ ...category, archived })}
        onRemove={(category) => void remove(category.id)}
      />
    </>
  );
}

export default CategoriesPage;
