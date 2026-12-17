import { useMemo } from 'react';
import { accountMiniBudgets, type MiniBudgetAccounting } from '../../functions/accountMiniBudgets';
import type { SetAsideLine } from '../../functions/listMiniBudgetSetAside';
import type { PlainDate } from '../../functions/plainDate';
import {
  useAllowancesStore,
  useMiniBudgetFundingStore,
  usePurchasesStore,
  usePayPeriodsStore,
  useSavingsPlansStore,
  useSavingsActivityStore,
  useMiniBudgetSavingsLinksStore,
  useMiniBudgetReleasesStore,
} from './entityStores';
import { listPeriods } from './listPeriods';

export function getMiniBudgetAccounting(asOf?: PlainDate): MiniBudgetAccounting {
  return accountMiniBudgets({
    allowances: Object.values(useAllowancesStore.getState().byId),
    funding: Object.values(useMiniBudgetFundingStore.getState().byId),
    purchases: Object.values(usePurchasesStore.getState().byId),
    payPeriods: listPeriods(),
    savingsPlans: Object.values(useSavingsPlansStore.getState().byId),
    savingsActivity: Object.values(useSavingsActivityStore.getState().byId),
    links: Object.values(useMiniBudgetSavingsLinksStore.getState().byId),
    releases: Object.values(useMiniBudgetReleasesStore.getState().byId),
    ...(asOf !== undefined && { asOf }),
  });
}

/** The same replay for cards, paycheck totals, and savings reconciliation. */
export function useMiniBudgetAccounting(asOf?: PlainDate): MiniBudgetAccounting {
  const allowances = useAllowancesStore((state) => state.byId);
  const funding = useMiniBudgetFundingStore((state) => state.byId);
  const purchases = usePurchasesStore((state) => state.byId);
  const periods = usePayPeriodsStore((state) => state.byId);
  const plans = useSavingsPlansStore((state) => state.byId);
  const activity = useSavingsActivityStore((state) => state.byId);
  const links = useMiniBudgetSavingsLinksStore((state) => state.byId);
  const releases = useMiniBudgetReleasesStore((state) => state.byId);
  return useMemo(
    () =>
      accountMiniBudgets({
        allowances: Object.values(allowances),
        funding: Object.values(funding),
        purchases: Object.values(purchases),
        payPeriods: Object.values(periods),
        savingsPlans: Object.values(plans),
        savingsActivity: Object.values(activity),
        links: Object.values(links),
        releases: Object.values(releases),
        ...(asOf !== undefined && { asOf }),
      }),
    [allowances, funding, purchases, periods, plans, activity, links, releases, asOf],
  );
}

export function summarizeMiniBudgetPeriod(
  accounting: MiniBudgetAccounting,
  allowances: readonly { id: string; name: string; deleted: boolean }[],
  periodId: string,
) {
  const byBudget = new Map<string, number>();
  const spentByFunding = new Map<string, number>();
  let spendingCents = accounting.directByPeriod.get(periodId) ?? 0;
  for (const reserve of accounting.reserves.values()) {
    const source = reserve.funding;
    if (
      source.source !== 'paycheck' ||
      source.sourceKind === 'linkedPlan' ||
      source.periodId !== periodId
    )
      continue;
    let spentFromThisPaycheck = 0;
    for (const purchase of accounting.purchaseCoverage.values()) {
      if (purchase.periodId !== periodId) continue;
      spentFromThisPaycheck += purchase.sources
        .filter((row) => row.fundingId === source.id)
        .reduce((sum, row) => sum + row.cents, 0);
    }
    spendingCents += spentFromThisPaycheck;
    spentByFunding.set(source.id, spentFromThisPaycheck);
    byBudget.set(
      source.allowanceId,
      (byBudget.get(source.allowanceId) ?? 0) + reserve.addedCents - spentFromThisPaycheck,
    );
  }
  const setAside: SetAsideLine[] = [];
  for (const [allowanceId, cents] of byBudget) {
    const budget = allowances.find((row) => row.id === allowanceId && !row.deleted);
    if (budget && cents > 0) setAside.push({ allowanceId, name: budget.name, cents });
  }
  return {
    setAside,
    spendingCents,
    spentByFunding,
    releasedReserveCents: accounting.releaseCreditsByPeriod.get(periodId) ?? 0,
    issues: accounting.issues,
  };
}

export function getMiniBudgetPeriod(periodId: string) {
  return summarizeMiniBudgetPeriod(
    getMiniBudgetAccounting(),
    Object.values(useAllowancesStore.getState().byId),
    periodId,
  );
}

export function useMiniBudgetPeriod(periodId: string) {
  const accounting = useMiniBudgetAccounting();
  const allowances = useAllowancesStore((state) => state.byId);
  return useMemo(
    () => summarizeMiniBudgetPeriod(accounting, Object.values(allowances), periodId),
    [accounting, allowances, periodId],
  );
}

/** Unused reservations from this paycheck; same-paycheck purchases appear as spending. */
export function getMiniBudgetSetAside(periodId: string): SetAsideLine[] {
  return getMiniBudgetPeriod(periodId).setAside;
}

export function useMiniBudgetSetAside(periodId: string): SetAsideLine[] {
  return useMiniBudgetPeriod(periodId).setAside;
}

export const totalSetAside = (lines: readonly SetAsideLine[]) =>
  lines.reduce((sum, line) => sum + line.cents, 0);

/** Mini budget spending past its money in, by paycheck id, read once (for non-React code). */
export function getMiniBudgetOverspend(): Map<string, number> {
  return getMiniBudgetAccounting().directByPeriod;
}

/** Mini budget spending past its money in that comes out of this paycheck. */
export function useMiniBudgetOverspend(periodId: string): number {
  return useMiniBudgetAccounting().directByPeriod.get(periodId) ?? 0;
}
