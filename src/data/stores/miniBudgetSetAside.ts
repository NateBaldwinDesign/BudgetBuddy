import { useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { listMiniBudgetSetAside, type SetAsideLine } from '../../functions/listMiniBudgetSetAside';
import { useAllowancesStore, useMiniBudgetFundingStore } from './entityStores';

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
