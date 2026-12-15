import { useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { listMiniBudgetSetAside, type SetAsideLine } from '../../functions/listMiniBudgetSetAside';
import { overspendMiniBudgets } from '../../functions/overspendMiniBudgets';
import { useAllowancesStore, useMiniBudgetFundingStore, usePurchasesStore } from './entityStores';

/** Money one paycheck sets aside for mini budgets, read once (for non-React code). */
export function getMiniBudgetSetAside(periodId: string): SetAsideLine[] {
  return listMiniBudgetSetAside(
    Object.values(useMiniBudgetFundingStore.getState().byId),
    Object.values(useAllowancesStore.getState().byId),
    periodId,
  );
}

/** Same as getMiniBudgetSetAside, updating as money in or mini budgets change. */
export function useMiniBudgetSetAside(periodId: string): SetAsideLine[] {
  const funding = useMiniBudgetFundingStore(useShallow((state) => Object.values(state.byId)));
  const allowances = useAllowancesStore(useShallow((state) => Object.values(state.byId)));
  return useMemo(
    () => listMiniBudgetSetAside(funding, allowances, periodId),
    [funding, allowances, periodId],
  );
}

export const totalSetAside = (lines: readonly SetAsideLine[]) =>
  lines.reduce((sum, line) => sum + line.cents, 0);

/** Mini budget spending past its money in, by paycheck id, read once (for non-React code). */
export function getMiniBudgetOverspend(): Map<string, number> {
  return overspendMiniBudgets({
    allowances: Object.values(useAllowancesStore.getState().byId),
    funding: Object.values(useMiniBudgetFundingStore.getState().byId),
    purchases: Object.values(usePurchasesStore.getState().byId),
  });
}

/** Mini budget spending past its money in that comes out of this paycheck. */
export function useMiniBudgetOverspend(periodId: string): number {
  const funding = useMiniBudgetFundingStore((state) => state.byId);
  const allowances = useAllowancesStore((state) => state.byId);
  const purchases = usePurchasesStore((state) => state.byId);
  return useMemo(
    () =>
      overspendMiniBudgets({
        allowances: Object.values(allowances),
        funding: Object.values(funding),
        purchases: Object.values(purchases),
      }).get(periodId) ?? 0,
    [funding, allowances, purchases, periodId],
  );
}
