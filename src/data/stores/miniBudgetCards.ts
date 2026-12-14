import { useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import {
  doesMiniBudgetOverlap,
  summarizeMiniBudget,
  type MiniBudgetSummary,
} from '../../functions/summarizeMiniBudget';
import {
  useAllowancesStore,
  useMiniBudgetFundingStore,
  useMiniBudgetGroupsStore,
  useMiniBudgetLinesStore,
  usePayPeriodsStore,
  usePurchasesStore,
} from './entityStores';

export interface MiniBudgetCard {
  allowanceId: string;
  name: string;
  summary: MiniBudgetSummary;
}

/** Mini budgets whose spending window touches this paycheck, each with its totals. */
export function useMiniBudgetCards(periodId: string): MiniBudgetCard[] {
  const period = usePayPeriodsStore((state) => state.byId[periodId]);
  const allowances = useAllowancesStore(useShallow((state) => Object.values(state.byId)));
  const funding = useMiniBudgetFundingStore(useShallow((state) => Object.values(state.byId)));
  const groups = useMiniBudgetGroupsStore(useShallow((state) => Object.values(state.byId)));
  const lines = useMiniBudgetLinesStore(useShallow((state) => Object.values(state.byId)));
  const purchases = usePurchasesStore(useShallow((state) => Object.values(state.byId)));
  return useMemo(() => {
    if (!period) return [];
    return allowances
      .filter(
        (budget) =>
          budget.kind === 'miniBudget' &&
          !budget.deleted &&
          !budget.archived &&
          doesMiniBudgetOverlap(budget, period),
      )
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((budget) => ({
        allowanceId: budget.id,
        name: budget.name,
        summary: summarizeMiniBudget({ budget, funding, groups, lines, purchases }),
      }));
  }, [period, allowances, funding, groups, lines, purchases]);
}
