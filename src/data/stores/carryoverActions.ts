import { useMemo } from 'react';
import { calculateCarryovers, type Carryover } from '../../functions/calculateCarryovers';
import { todayPlainDate, type PlainDate } from '../../functions/plainDate';
import { totalGoalSavings } from '../../functions/planGoalSavings';
import { summarizePeriod } from '../../functions/summarizePeriod';
import {
  useAllowancesStore,
  useBillOccurrencesStore,
  useSavingsActivityStore,
  useSavingsPlansStore,
  useMiniBudgetFundingStore,
  useMiniBudgetSavingsLinksStore,
  useMiniBudgetReleasesStore,
  useSavingsGoalsStore,
  useIncomeEntriesStore,
  usePayPeriodsStore,
  usePurchasesStore,
  useSpendingLimitsStore,
  useSettingsStore,
} from './entityStores';
import { listPeriods, listVisible } from './listPeriods';
import { getGoalSavingsForPeriod } from './goalSavings';
import { withoutMiniBudgetPurchases } from '../../functions/withoutMiniBudgetPurchases';
import { getMiniBudgetPeriod, totalSetAside } from './miniBudgetSetAside';
import { getMonthlyPlan } from './monthlyPlan';
import { resolveAllowanceFunding } from '../../functions/resolveAllowanceFunding';
import { totalSpendingForPeriod } from '../../functions/totalSpendingForPeriod';
import { useAllowanceFundingChangesStore } from './entityStores';

/** Old "Roll over" choices added the leftover as an income entry with this id prefix. */
const OLD_ROLLOVER_PREFIX = 'rollover_';

const NO_CARRYOVER: Carryover = { cents: 0, calculatedCents: 0, isCorrected: false };

function groupByPeriod<Row extends { periodId: string | null }>(
  rows: readonly Row[],
): Map<string, Row[]> {
  const groups = new Map<string, Row[]>();
  for (const row of rows) {
    if (row.periodId === null) continue;
    const group = groups.get(row.periodId) ?? [];
    group.push(row);
    groups.set(row.periodId, group);
  }
  return groups;
}

function readData() {
  const income = listVisible(useIncomeEntriesStore.getState().byId);
  const purchases = withoutMiniBudgetPurchases(
    listVisible(usePurchasesStore.getState().byId),
    Object.values(useAllowancesStore.getState().byId),
  );
  return {
    income,
    incomeByPeriod: groupByPeriod(income),
    occurrencesByPeriod: groupByPeriod(listVisible(useBillOccurrencesStore.getState().byId)),
    purchases,
    allowances: Object.values(useAllowancesStore.getState().byId),
    limits: Object.values(useSpendingLimitsStore.getState().byId),
    periodsById: usePayPeriodsStore.getState().byId,
    plan: getMonthlyPlan(),
  };
}

type Data = ReturnType<typeof readData>;

/**
 * What a paycheck leaves before adding what it carried in: the same "Left in paycheck"
 * formula the paycheck screen uses, so a finished paycheck keeps its number (decision 0057).
 */
function leftBeforeCarryover(
  data: Data,
  periodId: string,
  hasEnded: boolean,
  today: PlainDate = todayPlainDate(),
): number {
  const miniBudget = getMiniBudgetPeriod(periodId);
  const ordinaryFunding = resolveAllowanceFunding(data.limits, data.purchases, data.plan);
  return summarizePeriod({
    income: data.incomeByPeriod.get(periodId) ?? [],
    occurrences: data.occurrencesByPeriod.get(periodId) ?? [],
    ...totalSpendingForPeriod({
      limits: data.limits,
      allowances: data.allowances,
      purchases: data.purchases,
      periodId,
      endDate: data.periodsById[periodId]?.endDate,
      plan: data.plan,
    }),
    miniBudgetSpendingCents: miniBudget.spendingCents,
    releasedReserveCents:
      miniBudget.releasedReserveCents + (ordinaryFunding.periods.get(periodId)?.releasedCents ?? 0),
    savingsCents: totalGoalSavings(getGoalSavingsForPeriod(periodId, today), hasEnded),
    setAsideCents: totalSetAside(miniBudget.setAside),
    correctionCents: data.periodsById[periodId]?.balanceCorrectionCents ?? 0,
  }).leftInPaycheckCents;
}

/** "From last paycheck" for every paycheck, by id. */
export function getCarryovers(today: PlainDate = todayPlainDate()): Record<string, Carryover> {
  const data = readData();
  const periods = listPeriods();
  const endDates = new Map(periods.map((period) => [period.id, period.endDate]));
  const withOldRollover = new Set(
    data.income
      .filter((entry) => entry.id.startsWith(OLD_ROLLOVER_PREFIX) && entry.periodId !== null)
      .map((entry) => entry.periodId as string),
  );
  return calculateCarryovers(
    periods,
    (period) =>
      leftBeforeCarryover(data, period.id, (endDates.get(period.id) ?? '') < today, today),
    withOldRollover,
  );
}

/** "From last paycheck" for one paycheck. Updates as data changes. */
export function useCarryover(periodId: string): Carryover {
  const periodsById = usePayPeriodsStore((state) => state.byId);
  const incomeById = useIncomeEntriesStore((state) => state.byId);
  const occurrencesById = useBillOccurrencesStore((state) => state.byId);
  const purchasesById = usePurchasesStore((state) => state.byId);
  const limitsById = useSpendingLimitsStore((state) => state.byId);
  const allowancesById = useAllowancesStore((state) => state.byId);
  const goalsById = useSavingsGoalsStore((state) => state.byId);
  const savingsById = useSavingsActivityStore((state) => state.byId);
  const savingsPlansById = useSavingsPlansStore((state) => state.byId);
  const fundingById = useMiniBudgetFundingStore((state) => state.byId);
  const linksById = useMiniBudgetSavingsLinksStore((state) => state.byId);
  const releasesById = useMiniBudgetReleasesStore((state) => state.byId);
  const settingsById = useSettingsStore((state) => state.byId);
  const allowanceChangesById = useAllowanceFundingChangesStore((state) => state.byId);
  return useMemo(
    () => getCarryovers()[periodId] ?? NO_CARRYOVER,
    // getCarryovers reads these stores directly; listing them recomputes when they change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      periodId,
      periodsById,
      incomeById,
      occurrencesById,
      purchasesById,
      limitsById,
      allowancesById,
      goalsById,
      savingsById,
      savingsPlansById,
      fundingById,
      linksById,
      releasesById,
      settingsById,
      allowanceChangesById,
    ],
  );
}

/** A finished paycheck's leftover: what its "Left in paycheck" showed on its last day. */
export function calculateLeftover(periodId: string, today: PlainDate = todayPlainDate()): number {
  const data = readData();
  const period = data.plan.periods.find((row) => row.id === periodId);
  const issues = resolveAllowanceFunding(data.limits, data.purchases, data.plan).issues.filter(
    (issue) => period && issue.effectiveDate <= period.startDate,
  );
  if (issues.length) throw new Error(issues.map((issue) => issue.message).join(' '));
  const carryover = getCarryovers(today)[periodId] ?? NO_CARRYOVER;
  return leftBeforeCarryover(data, periodId, true, today) + carryover.cents;
}

/**
 * Saves the real "From last paycheck" amount (null goes back to our estimate). A corrected
 * amount replaces an old "Left over" income entry in that paycheck, so it isn't counted twice.
 */
export async function saveCarryoverCorrection(
  periodId: string,
  cents: number | null,
): Promise<void> {
  const period = usePayPeriodsStore.getState().byId[periodId];
  if (!period || period.deleted) return;
  await usePayPeriodsStore.getState().save({ ...period, carryoverCents: cents });
  if (cents === null) return;
  const oldRollovers = listVisible(useIncomeEntriesStore.getState().byId).filter(
    (entry) => entry.periodId === periodId && entry.id.startsWith(OLD_ROLLOVER_PREFIX),
  );
  for (const entry of oldRollovers) await useIncomeEntriesStore.getState().remove(entry.id);
}
