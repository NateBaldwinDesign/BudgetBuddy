import { buildSummaryRows } from '../../functions/buildSummaryRows';
import { findPeriodForDate } from '../../functions/findPeriodForDate';
import type { PlainDate } from '../../functions/plainDate';
import { summarizeLimits } from '../../functions/summarizeLimits';
import { withoutMiniBudgetPurchases } from '../../functions/withoutMiniBudgetPurchases';
import { getMonthlyPlan } from './monthlyPlan';
import {
  useAllowancesStore,
  useBillOccurrencesStore,
  useBillsStore,
  useCategoriesStore,
  useDebtsStore,
  useIncomeEntriesStore,
  usePayPeriodsStore,
  usePurchasesStore,
  useSpendingLimitsStore,
} from './entityStores';
import { listVisible } from './listPeriods';

/** The "This Pay Period" sheet tab for the pay period containing today, or null if there isn't one. */
export function buildCurrentSummaryRows(today: PlainDate): string[][] | null {
  const period = findPeriodForDate(today, listVisible(usePayPeriodsStore.getState().byId));
  if (!period) return null;
  const categories = Object.values(useCategoriesStore.getState().byId);
  const categoryName = (id: string) =>
    categories.find((category) => category.id === id)?.name ?? 'Other';
  const autoPayIds = new Set(
    [...listVisible(useBillsStore.getState().byId), ...listVisible(useDebtsStore.getState().byId)]
      .filter((item) => item.autoPay)
      .map((item) => item.id),
  );
  const inPeriod = <Row extends { periodId: string | null; deleted: boolean }>(
    byId: Record<string, Row>,
  ) => listVisible(byId).filter((row) => row.periodId === period.id);

  return buildSummaryRows({
    startDate: period.startDate,
    endDate: period.endDate,
    bills: inPeriod(useBillOccurrencesStore.getState().byId).map((occurrence) => ({
      dueDate: occurrence.dueDate,
      name: occurrence.name,
      categoryName: categoryName(occurrence.categoryId),
      amountCents: occurrence.actualAmountCents ?? occurrence.plannedAmountCents,
      isAutoPay: autoPayIds.has(occurrence.itemId),
      isPaid: occurrence.isPaid,
    })),
    income: inPeriod(useIncomeEntriesStore.getState().byId).map((entry) => ({
      date: entry.date,
      name: entry.name,
      amountCents: entry.actualCents ?? entry.expectedCents,
      isReceived: entry.isReceived,
    })),
    limits: summarizeLimits({
      allowances: Object.values(useAllowancesStore.getState().byId),
      limits: Object.values(useSpendingLimitsStore.getState().byId),
      purchases: withoutMiniBudgetPurchases(
        Object.values(usePurchasesStore.getState().byId),
        Object.values(useAllowancesStore.getState().byId),
      ),
      periodId: period.id,
      plan: getMonthlyPlan(),
    }),
  });
}
