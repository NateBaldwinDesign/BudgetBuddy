import { useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { getLimitStatus, type LimitStatus } from '../../functions/getLimitStatus';
import { summarizeLimits, type LimitSummary } from '../../functions/summarizeLimits';
import { todayPlainDate } from '../../functions/plainDate';
import { withoutArchivedLimits } from '../../functions/withoutArchivedLimits';
import { withoutMiniBudgetPurchases } from '../../functions/withoutMiniBudgetPurchases';
import {
  useAllowances,
  useAllowancesStore,
  usePayPeriodsStore,
  usePurchasesStore,
  useSpendingLimitsStore,
} from './entityStores';
import { useMonthlyPlan } from './monthlyPlan';
import { useSetting } from './settings';

export interface LimitSummaryWithStatus {
  summary: LimitSummary;
  status: LimitStatus;
}

/** Our warning levels (as percents of a limit) from shared settings. */
export function useWarningLevels() {
  const info = useSetting('warningInfoPercent');
  const caution = useSetting('warningCautionPercent');
  const danger = useSetting('warningDangerPercent');
  return useMemo(
    () => ({ info: Number(info), caution: Number(caution), danger: Number(danger) }),
    [info, caution, danger],
  );
}

/** Spending per allowance for one pay period, each with its warning status. */
export function useLimitSummaries(periodId: string): LimitSummaryWithStatus[] {
  const allowances = useAllowances();
  const limits = useSpendingLimitsStore(useShallow((state) => Object.values(state.byId)));
  const purchases = usePurchasesStore(useShallow((state) => Object.values(state.byId)));
  // All allowances, archived too, so an archived mini budget's purchases stay out.
  const allAllowances = useAllowancesStore(useShallow((state) => Object.values(state.byId)));
  const levels = useWarningLevels();
  const plan = useMonthlyPlan();
  const endDate = usePayPeriodsStore((state) => state.byId[periodId]?.endDate);
  return useMemo(() => {
    const counted = withoutMiniBudgetPurchases(purchases, allAllowances);
    return summarizeLimits({
      allowances,
      limits: withoutArchivedLimits({
        limits,
        allowances: allAllowances,
        purchases: counted,
        periodId,
        hasEnded: endDate !== undefined && endDate < todayPlainDate(),
        plan,
      }),
      purchases: counted,
      periodId,
      plan,
    }).map((summary) => ({
      summary,
      status:
        summary.limitCents === null
          ? 'ok'
          : getLimitStatus(summary.usedCents, summary.limitCents, levels),
    }));
  }, [allowances, allAllowances, limits, purchases, periodId, levels, plan, endDate]);
}
