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
import { useMiniBudgetAccounting } from './miniBudgetSetAside';

export interface MiniBudgetCard {
  allowanceId: string;
  name: string;
  summary: MiniBudgetSummary;
  reserveCents: number;
  directCents: number;
  periodMoneyInCents: number;
  issues: readonly string[];
  snapshotDate: string;
}

/** Mini budgets whose spending window touches this paycheck, each with its totals. */
export function useMiniBudgetCards(periodId: string): MiniBudgetCard[] {
  const period = usePayPeriodsStore((state) => state.byId[periodId]);
  const allowances = useAllowancesStore(useShallow((state) => Object.values(state.byId)));
  const funding = useMiniBudgetFundingStore(useShallow((state) => Object.values(state.byId)));
  const groups = useMiniBudgetGroupsStore(useShallow((state) => Object.values(state.byId)));
  const lines = useMiniBudgetLinesStore(useShallow((state) => Object.values(state.byId)));
  const purchases = usePurchasesStore(useShallow((state) => Object.values(state.byId)));
  const accounting = useMiniBudgetAccounting(period?.endDate);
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
      .map((budget) => {
        const reserves = [...accounting.reserves.values()].filter(
          (row) =>
            row.funding.allowanceId === budget.id &&
            row.availableDate &&
            row.availableDate <= period.endDate,
        );
        return {
          allowanceId: budget.id,
          name: budget.name,
          summary: {
            ...summarizeMiniBudget({
              budget,
              funding,
              groups,
              lines,
              purchases: purchases.filter((row) => row.date <= period.endDate),
            }),
            moneyInCents: reserves.reduce((sum, row) => sum + row.addedCents, 0),
          },
          reserveCents: reserves.reduce((sum, row) => sum + row.remainingCents, 0),
          directCents: [...accounting.purchaseCoverage.values()]
            .filter((row) => row.allowanceId === budget.id && row.periodId === periodId)
            .reduce((sum, row) => sum + row.directCents, 0),
          periodMoneyInCents: reserves
            .filter((row) => row.availableDate !== null && row.availableDate >= period.startDate)
            .reduce((sum, row) => sum + row.addedCents, 0),
          issues: accounting.issues,
          snapshotDate: period.endDate,
        };
      });
  }, [period, periodId, allowances, funding, groups, lines, purchases, accounting]);
}
