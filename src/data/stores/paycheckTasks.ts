import { useMemo } from 'react';
import { getGoalSavingsForPeriod } from './goalSavings';
import { goalPaymentId } from '../../functions/planGoalSavings';
import { listPaycheckTasks, type PaycheckTask } from '../../functions/listPaycheckTasks';
import type { PlainDate } from '../../functions/plainDate';
import {
  useAllowancesStore,
  useBillOccurrencesStore,
  useBillsStore,
  useDebtsStore,
  useIncomeEntriesStore,
  useMiniBudgetFundingStore,
  usePayPeriodsStore,
  useSavingsActivityStore,
  useSavingsGoalsStore,
  useSavingsPlansStore,
  usePurchasesStore,
  useMiniBudgetSavingsLinksStore,
  useMiniBudgetReleasesStore,
} from './entityStores';
import { getMiniBudgetPeriod } from './miniBudgetSetAside';

export function getPaycheckTasks(periodId: string, today: PlainDate): PaycheckTask[] {
  const periods = Object.values(usePayPeriodsStore.getState().byId).filter((row) => !row.deleted);
  const currentPeriodId =
    periods.find((row) => row.startDate <= today && today <= row.endDate)?.id ?? null;
  const period = periods.find((row) => row.id === periodId);
  const allowances = useAllowancesStore.getState().byId;
  const plans = useSavingsPlansStore.getState().byId;
  const miniBudget = getMiniBudgetPeriod(periodId);
  const items = [
    ...Object.values(useBillsStore.getState().byId),
    ...Object.values(useDebtsStore.getState().byId),
  ];
  return listPaycheckTasks({
    periodId,
    currentPeriodId,
    today,
    autoPayItemIds: new Set(
      items.filter((item) => item.autoPay && !item.deleted).map((item) => item.id),
    ),
    income: Object.values(useIncomeEntriesStore.getState().byId),
    bills: Object.values(useBillOccurrencesStore.getState().byId),
    savings: getGoalSavingsForPeriod(periodId, today).flatMap((line) => {
      const id = line.planId ?? goalPaymentId(line.goalId, periodId);
      if (period && period.endDate < today && !line.isPersistent) return [];
      return [
        {
          id,
          name: line.name,
          date: plans[id]?.date ?? period?.startDate ?? today,
          pendingCents: line.pendingCents ?? (line.savedCents === null ? line.plannedCents : 0),
        },
      ];
    }),
    funding: Object.values(useMiniBudgetFundingStore.getState().byId).map((row) => ({
      ...row,
      spentCents: miniBudget.spentByFunding.get(row.id) ?? 0,
      name: allowances[row.allowanceId]?.name ?? 'Unavailable mini budget',
    })),
  });
}

/** Reuses the same task derivation for the summary, prior-paycheck review, and closing prompt. */
export function usePaycheckTasks(today: PlainDate): Map<string, PaycheckTask[]> {
  const periods = usePayPeriodsStore((state) => state.byId);
  const income = useIncomeEntriesStore((state) => state.byId);
  const occurrences = useBillOccurrencesStore((state) => state.byId);
  const bills = useBillsStore((state) => state.byId);
  const debts = useDebtsStore((state) => state.byId);
  const goals = useSavingsGoalsStore((state) => state.byId);
  const plans = useSavingsPlansStore((state) => state.byId);
  const savings = useSavingsActivityStore((state) => state.byId);
  const funding = useMiniBudgetFundingStore((state) => state.byId);
  const allowances = useAllowancesStore((state) => state.byId);
  const purchases = usePurchasesStore((state) => state.byId);
  const links = useMiniBudgetSavingsLinksStore((state) => state.byId);
  const releases = useMiniBudgetReleasesStore((state) => state.byId);
  return useMemo(
    () =>
      new Map(
        Object.values(periods)
          .filter((row) => !row.deleted)
          .map((row) => [row.id, getPaycheckTasks(row.id, today)]),
      ),
    // The shared imperative selector reads these subscriptions.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      periods,
      income,
      occurrences,
      bills,
      debts,
      goals,
      plans,
      savings,
      funding,
      allowances,
      purchases,
      links,
      releases,
      today,
    ],
  );
}
