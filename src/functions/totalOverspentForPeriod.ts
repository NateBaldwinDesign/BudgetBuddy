import type { Purchase } from '../data/schemas';
import { listAllowancePeriodIds, paycheckFor, type MonthlyPlan } from './monthlyAllowances';
import { listLimitsForPeriod, listMonthLimits, type LimitFields } from './totalLimitsForPeriod';

export type PurchaseFields = Pick<Purchase, 'allowanceId' | 'amountCents' | 'periodId' | 'deleted'>;

/** Spending per allowance in the given paychecks, in cents. */
export function sumSpendingByAllowance(
  purchases: readonly PurchaseFields[],
  periodIds: ReadonlySet<string>,
): Map<string, number> {
  const used = new Map<string, number>();
  for (const purchase of purchases) {
    if (purchase.deleted || !purchase.allowanceId || !periodIds.has(purchase.periodId ?? ''))
      continue;
    used.set(purchase.allowanceId, (used.get(purchase.allowanceId) ?? 0) + purchase.amountCents);
  }
  return used;
}

/**
 * How much was spent beyond each allowance's limit in a pay period, added up, in cents.
 * An allowance with no limit counts as $0, so all of its spending is over. A monthly
 * allowance's overage lands in the paycheck whose spending went past its allowance period's limit
 * (see listAllowancePeriodIds).
 */
export function totalOverspentForPeriod(
  limits: readonly LimitFields[],
  purchases: readonly PurchaseFields[],
  periodId: string,
  plan?: MonthlyPlan,
): number {
  const monthlyIds = plan?.monthlyIds ?? new Set<string>();
  const limitByAllowance = listLimitsForPeriod(limits, periodId, plan);
  let total = 0;
  for (const [allowanceId, used] of sumSpendingByAllowance(purchases, new Set([periodId]))) {
    if (monthlyIds.has(allowanceId)) continue;
    total += Math.max(0, used - (limitByAllowance.get(allowanceId) ?? 0));
  }
  if (!plan || monthlyIds.size === 0) return total;

  const monthLimits = listMonthLimits(limits, periodId, plan);
  for (const allowanceId of monthlyIds) {
    const ids = listAllowancePeriodIds(plan.periods, periodId, paycheckFor(plan, allowanceId));
    const throughIds = ids.slice(0, ids.indexOf(periodId) + 1);
    const before = sumSpendingByAllowance(purchases, new Set(throughIds.slice(0, -1)));
    const through = sumSpendingByAllowance(purchases, new Set(throughIds));
    const limit = monthLimits.get(allowanceId) ?? 0;
    const overThrough = Math.max(0, (through.get(allowanceId) ?? 0) - limit);
    const overBefore = Math.max(0, (before.get(allowanceId) ?? 0) - limit);
    total += overThrough - overBefore;
  }
  return total;
}
