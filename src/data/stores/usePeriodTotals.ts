import { useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { EntityOf } from '../schemas';
import type { MonthlyPlan } from '../../functions/monthlyAllowances';
import { todayPlainDate, type PlainDate } from '../../functions/plainDate';
import { totalGoalSavings, type GoalSavingsLine } from '../../functions/planGoalSavings';
import { summarizePeriod, type PeriodTotals } from '../../functions/summarizePeriod';
import { totalLimitsForPeriod } from '../../functions/totalLimitsForPeriod';
import { totalOverspentForPeriod } from '../../functions/totalOverspentForPeriod';
import { withoutArchivedLimits } from '../../functions/withoutArchivedLimits';
import { withoutMiniBudgetPurchases } from '../../functions/withoutMiniBudgetPurchases';
import type { SetAsideLine } from '../../functions/listMiniBudgetSetAside';
import { getCarryovers, useCarryover } from './carryoverActions';
import { getGoalSavingsForPeriod, useGoalSavingsForPeriod } from './goalSavings';
import {
  getMiniBudgetOverspend,
  getMiniBudgetSetAside,
  useMiniBudgetOverspend,
  useMiniBudgetSetAside,
  totalSetAside,
} from './miniBudgetSetAside';
import { getMonthlyPlan, useMonthlyPlan } from './monthlyPlan';
import {
  useAllowancesStore,
  useBillOccurrencesStore,
  useIncomeEntriesStore,
  usePayPeriodsStore,
  useOccurrencesForPeriod,
  usePurchasesStore,
  useSpendingLimitsStore,
  useMiniBudgetFundingStore,
} from './entityStores';

interface TotalsSources {
  income: readonly EntityOf<'incomeEntries'>[];
  occurrences: readonly EntityOf<'billOccurrences'>[];
  limits: readonly EntityOf<'spendingLimits'>[];
  purchases: readonly EntityOf<'purchases'>[];
  allowances: readonly EntityOf<'allowances'>[];
  plan: MonthlyPlan;
  goalSavings: readonly GoalSavingsLine[];
  setAside: readonly SetAsideLine[];
  miniBudgetOverCents: number;
  carryoverCents: number;
  correctionCents: number;
  hasEnded: boolean;
  funding: readonly EntityOf<'miniBudgetFunding'>[];
  isCurrent: boolean;
}

function computePeriodTotals(periodId: string, sources: TotalsSources): PeriodTotals {
  const purchases = withoutMiniBudgetPurchases(sources.purchases, sources.allowances);
  const limits = withoutArchivedLimits({
    limits: sources.limits,
    allowances: sources.allowances,
    purchases,
    periodId,
    hasEnded: sources.hasEnded,
    plan: sources.plan,
  });
  const nonBudgetSpendingCents = purchases.reduce(
    (sum, purchase) =>
      !purchase.deleted && purchase.periodId === periodId && purchase.allowanceId === null
        ? sum + purchase.amountCents
        : sum,
    0,
  );
  return summarizePeriod({
    income: sources.income,
    occurrences: sources.occurrences,
    allowancesCents: totalLimitsForPeriod(limits, periodId, sources.plan),
    overagesCents:
      totalOverspentForPeriod(limits, purchases, periodId, sources.plan) +
      sources.miniBudgetOverCents,
    nonBudgetSpendingCents,
    savingsCents: totalGoalSavings(sources.goalSavings, sources.hasEnded),
    savingsNotTransferredCents: sources.goalSavings.reduce(
      (sum, line) =>
        sum +
        (line.isPersistent || !sources.hasEnded
          ? (line.pendingCents ?? (line.savedCents === null ? line.plannedCents : 0))
          : 0),
      0,
    ),
    setAsideNotTransferredCents: sources.funding.reduce(
      (sum, row) =>
        !row.deleted &&
        row.periodId === periodId &&
        row.source === 'paycheck' &&
        row.transferStatus === 'planned'
          ? sum + Math.max(row.amountCents - row.transferredCents, 0)
          : sum,
      0,
    ),
    setAsideUntrackedCents: sources.isCurrent
      ? sources.funding.reduce(
          (sum, row) =>
            !row.deleted &&
            row.periodId === periodId &&
            row.source === 'paycheck' &&
            row.transferStatus === 'untracked'
              ? sum + row.amountCents
              : sum,
          0,
        )
      : 0,
    setAsideCents: totalSetAside(sources.setAside),
    carryoverCents: sources.carryoverCents,
    correctionCents: sources.correctionCents,
  });
}

/** The lines at the top of one pay period, read once (for non-React code like the sheet tab). */
export function getPeriodTotals(
  periodId: string,
  today: PlainDate = todayPlainDate(),
): PeriodTotals {
  const period = usePayPeriodsStore.getState().byId[periodId];
  const inPeriod = <Row extends { periodId: string | null; deleted: boolean }>(
    byId: Record<string, Row>,
  ) => Object.values(byId).filter((row) => !row.deleted && row.periodId === periodId);
  return computePeriodTotals(periodId, {
    income: inPeriod(useIncomeEntriesStore.getState().byId),
    occurrences: inPeriod(useBillOccurrencesStore.getState().byId),
    limits: Object.values(useSpendingLimitsStore.getState().byId),
    purchases: Object.values(usePurchasesStore.getState().byId),
    allowances: Object.values(useAllowancesStore.getState().byId),
    plan: getMonthlyPlan(),
    goalSavings: getGoalSavingsForPeriod(periodId, today),
    setAside: getMiniBudgetSetAside(periodId),
    miniBudgetOverCents: getMiniBudgetOverspend().get(periodId) ?? 0,
    carryoverCents: getCarryovers(today)[periodId]?.cents ?? 0,
    correctionCents: period?.balanceCorrectionCents ?? 0,
    hasEnded: period !== undefined && period.endDate < today,
    isCurrent: period !== undefined && period.startDate <= today && today <= period.endDate,
    funding: Object.values(useMiniBudgetFundingStore.getState().byId),
  });
}

/** The lines at the top of one pay period. Updates as data changes. */
export function usePeriodTotals(periodId: string): PeriodTotals {
  const income = useIncomeEntriesStore(
    useShallow((state) =>
      Object.values(state.byId).filter((entry) => !entry.deleted && entry.periodId === periodId),
    ),
  );
  const occurrences = useOccurrencesForPeriod(periodId);
  const limitsById = useSpendingLimitsStore((state) => state.byId);
  const purchasesById = usePurchasesStore((state) => state.byId);
  const allowancesById = useAllowancesStore((state) => state.byId);
  const fundingById = useMiniBudgetFundingStore((state) => state.byId);
  const { cents: carryoverCents } = useCarryover(periodId);
  const plan = useMonthlyPlan();
  const goalSavings = useGoalSavingsForPeriod(periodId);
  const setAside = useMiniBudgetSetAside(periodId);
  const miniBudgetOverCents = useMiniBudgetOverspend(periodId);
  const endDate = usePayPeriodsStore((state) => state.byId[periodId]?.endDate);
  const startDate = usePayPeriodsStore((state) => state.byId[periodId]?.startDate);
  const correctionCents = usePayPeriodsStore(
    (state) => state.byId[periodId]?.balanceCorrectionCents ?? 0,
  );
  return useMemo(
    () =>
      computePeriodTotals(periodId, {
        income,
        occurrences,
        limits: Object.values(limitsById),
        purchases: Object.values(purchasesById),
        allowances: Object.values(allowancesById),
        plan,
        goalSavings,
        setAside,
        miniBudgetOverCents,
        carryoverCents,
        correctionCents,
        hasEnded: endDate !== undefined && endDate < todayPlainDate(),
        isCurrent:
          startDate !== undefined &&
          endDate !== undefined &&
          startDate <= todayPlainDate() &&
          todayPlainDate() <= endDate,
        funding: Object.values(fundingById),
      }),
    [
      income,
      occurrences,
      limitsById,
      purchasesById,
      allowancesById,
      periodId,
      carryoverCents,
      correctionCents,
      plan,
      goalSavings,
      setAside,
      miniBudgetOverCents,
      endDate,
      startDate,
      fundingById,
    ],
  );
}
