import type { MonthlyPlan } from './monthlyAllowances';
import type { PlainDate } from './plainDate';
import { totalLimitsForPeriod, type LimitFields } from './totalLimitsForPeriod';
import { totalOverspentForPeriod, type PurchaseFields } from './totalOverspentForPeriod';
import { withoutArchivedLimits } from './withoutArchivedLimits';

interface TotalSpendingInput {
  limits: readonly LimitFields[];
  allowances: Parameters<typeof withoutArchivedLimits>[0]['allowances'];
  /** Purchases with mini budget purchases already left out. */
  purchases: readonly PurchaseFields[];
  periodId: string;
  endDate: PlainDate | undefined;
  plan: MonthlyPlan;
}

/**
 * The Allowances, Overages, and Non-budget spending lines for one paycheck. The paycheck
 * screen, the "is done" prompt, and "From last paycheck" all use this, so a finished paycheck
 * keeps the number it showed on its last day (decision 0057).
 */
export function totalSpendingForPeriod({
  limits,
  allowances,
  purchases,
  periodId,
  endDate,
  plan,
}: TotalSpendingInput) {
  const counted = withoutArchivedLimits({
    limits,
    allowances,
    purchases,
    periodId,
    endDate,
    plan,
  });
  return {
    allowancesCents: totalLimitsForPeriod(counted, periodId, plan),
    overagesCents: totalOverspentForPeriod(counted, purchases, periodId, plan),
    nonBudgetSpendingCents: purchases.reduce(
      (sum, purchase) =>
        !purchase.deleted && purchase.periodId === periodId && purchase.allowanceId === null
          ? sum + purchase.amountCents
          : sum,
      0,
    ),
  };
}
