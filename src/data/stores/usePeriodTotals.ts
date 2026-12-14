import { useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { todayPlainDate } from '../../functions/plainDate';
import { totalGoalSavings } from '../../functions/planGoalSavings';
import { summarizePeriod, type PeriodTotals } from '../../functions/summarizePeriod';
import { totalLimitsForPeriod } from '../../functions/totalLimitsForPeriod';
import { totalOverspentForPeriod } from '../../functions/totalOverspentForPeriod';
import { withoutArchivedLimits } from '../../functions/withoutArchivedLimits';
import { withoutMiniBudgetPurchases } from '../../functions/withoutMiniBudgetPurchases';
import { useCarryover } from './carryoverActions';
import { useGoalSavingsForPeriod } from './goalSavings';
import { useMiniBudgetSetAside, totalSetAside } from './miniBudgetSetAside';
import { useMonthlyPlan } from './monthlyPlan';
import {
  useIncomeEntriesStore,
  usePayPeriodsStore,
  useOccurrencesForPeriod,
  useAllowancesStore,
  usePurchasesStore,
  useSpendingLimitsStore,
} from './entityStores';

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
  const { cents: carryoverCents } = useCarryover(periodId);
  const plan = useMonthlyPlan();
  const goalSavings = useGoalSavingsForPeriod(periodId);
  const setAside = useMiniBudgetSetAside(periodId);
  const endDate = usePayPeriodsStore((state) => state.byId[periodId]?.endDate);
  const correctionCents = usePayPeriodsStore(
    (state) => state.byId[periodId]?.balanceCorrectionCents ?? 0,
  );
  return useMemo(() => {
    const purchases = withoutMiniBudgetPurchases(
      Object.values(purchasesById),
      Object.values(allowancesById),
    );
    const limits = withoutArchivedLimits({
      limits: Object.values(limitsById),
      allowances: Object.values(allowancesById),
      purchases,
      periodId,
      hasEnded: endDate !== undefined && endDate < todayPlainDate(),
      plan,
    });
    const nonBudgetSpendingCents = purchases.reduce(
      (sum, purchase) =>
        !purchase.deleted && purchase.periodId === periodId && purchase.allowanceId === null
          ? sum + purchase.amountCents
          : sum,
      0,
    );
    return summarizePeriod({
      income,
      occurrences,
      allowancesCents: totalLimitsForPeriod(limits, periodId, plan),
      overagesCents: totalOverspentForPeriod(limits, purchases, periodId, plan),
      nonBudgetSpendingCents,
      savingsCents: totalGoalSavings(
        goalSavings,
        endDate !== undefined && endDate < todayPlainDate(),
      ),
      setAsideCents: totalSetAside(setAside),
      carryoverCents,
      correctionCents,
    });
  }, [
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
    endDate,
  ]);
}
