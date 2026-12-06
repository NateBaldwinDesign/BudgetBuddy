import { useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { summarizePeriod, type PeriodTotals } from '../../functions/summarizePeriod';
import { totalLimitsForPeriod } from '../../functions/totalLimitsForPeriod';
import { totalOverspentForPeriod } from '../../functions/totalOverspentForPeriod';
import {
  useBillsStore,
  useIncomeEntriesStore,
  useOccurrencesForPeriod,
  usePurchasesStore,
  useSpendingLimitsStore,
} from './entityStores';

/** Money in, bills, limits, and what's left for one pay period. Updates as data changes. */
export function usePeriodTotals(periodId: string): PeriodTotals {
  const income = useIncomeEntriesStore(
    useShallow((state) =>
      Object.values(state.byId).filter((entry) => !entry.deleted && entry.periodId === periodId),
    ),
  );
  const occurrences = useOccurrencesForPeriod(periodId);
  const billsById = useBillsStore((state) => state.byId);
  const limitsTotalCents = useSpendingLimitsStore((state) =>
    totalLimitsForPeriod(Object.values(state.byId), periodId),
  );
  const unassignedSpentCents = usePurchasesStore((state) =>
    Object.values(state.byId).reduce(
      (sum, purchase) =>
        !purchase.deleted && purchase.periodId === periodId && purchase.allowanceId === null
          ? sum + purchase.amountCents
          : sum,
      0,
    ),
  );
  const limitsById = useSpendingLimitsStore((state) => state.byId);
  const purchasesById = usePurchasesStore((state) => state.byId);
  const overspentCents = useMemo(
    () =>
      totalOverspentForPeriod(Object.values(limitsById), Object.values(purchasesById), periodId),
    [limitsById, purchasesById, periodId],
  );
  return useMemo(() => {
    const plannedExpenseItemIds = new Set(
      Object.values(billsById)
        .filter((bill) => bill.type === 'plannedExpense')
        .map((bill) => bill.id),
    );
    return summarizePeriod({
      income,
      occurrences,
      plannedExpenseItemIds,
      limitsTotalCents,
      unassignedSpentCents,
      overspentCents,
    });
  }, [income, occurrences, billsById, limitsTotalCents, unassignedSpentCents, overspentCents]);
}
