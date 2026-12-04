import { useMemo } from 'react';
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
import { saveDefaultLimit } from '../../data/stores/spendingActions';
import { createId } from '../../functions/createId';
import { listUsedCategoryIds } from '../../functions/listUsedCategoryIds';
import { todayPlainDate } from '../../functions/plainDate';
import { CategoryManager } from '../../patterns/CategoryManager';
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
      <CategoryManager
        categories={categories}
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
