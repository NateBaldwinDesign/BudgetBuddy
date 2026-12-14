import type { Allowance } from '../data/schemas';
import { listMonthPeriodIds, type MonthlyPlan } from './monthlyAllowances';
import type { LimitFields } from './totalLimitsForPeriod';
import type { PurchaseFields } from './totalOverspentForPeriod';

interface WithoutArchivedLimitsInput<Limit extends LimitFields> {
  limits: readonly Limit[];
  allowances: readonly Pick<Allowance, 'id' | 'archived'>[];
  purchases: readonly PurchaseFields[];
  periodId: string;
  hasEnded: boolean;
  plan?: MonthlyPlan;
}

/**
 * The limits that count for a paycheck. An archived allowance drops off paychecks that
 * haven't ended, unless purchases are still logged to it there (or that month, if it's
 * monthly). Paychecks that have ended keep it as it was.
 */
export function withoutArchivedLimits<Limit extends LimitFields>({
  limits,
  allowances,
  purchases,
  periodId,
  hasEnded,
  plan,
}: WithoutArchivedLimitsInput<Limit>): Limit[] {
  if (hasEnded) return [...limits];
  const archivedIds = new Set(
    allowances.filter((allowance) => allowance.archived).map((allowance) => allowance.id),
  );
  if (archivedIds.size === 0) return [...limits];
  const monthPeriodIds = new Set(plan ? listMonthPeriodIds(plan.periods, periodId) : [periodId]);
  const inUse = new Set<string>();
  for (const purchase of purchases) {
    if (purchase.deleted || !purchase.allowanceId || !archivedIds.has(purchase.allowanceId))
      continue;
    const isMonthly = plan?.monthlyIds.has(purchase.allowanceId) ?? false;
    const periodIds = isMonthly ? monthPeriodIds : new Set([periodId]);
    if (periodIds.has(purchase.periodId ?? '')) inUse.add(purchase.allowanceId);
  }
  return limits.filter(
    (limit) => !archivedIds.has(limit.allowanceId) || inUse.has(limit.allowanceId),
  );
}
