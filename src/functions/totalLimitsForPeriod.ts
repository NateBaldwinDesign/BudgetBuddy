import type { SpendingLimit } from '../data/schemas';
import { listMonthPeriodIds, shareForPaycheck, type MonthlyPlan } from './monthlyAllowances';

export type LimitFields = Pick<
  SpendingLimit,
  'allowanceId' | 'amountCents' | 'periodId' | 'deleted'
>;

function listOwnLimits(limits: readonly LimitFields[], periodId: string): Map<string, number> {
  const byAllowance = new Map<string, number>();
  for (const limit of limits) {
    if (limit.deleted || limit.periodId !== null) continue;
    byAllowance.set(limit.allowanceId, limit.amountCents);
  }
  for (const limit of limits) {
    if (!limit.deleted && limit.periodId === periodId)
      byAllowance.set(limit.allowanceId, limit.amountCents);
  }
  return byAllowance;
}

/**
 * Monthly allowances' amounts for the month this paycheck starts in. A "this month only"
 * amount is stored on the month's first paycheck.
 */
export function listMonthLimits(
  limits: readonly LimitFields[],
  periodId: string,
  plan: MonthlyPlan,
): Map<string, number> {
  const firstId = listMonthPeriodIds(plan.periods, periodId)[0] ?? periodId;
  const byAllowance = listOwnLimits(limits, firstId);
  for (const allowanceId of byAllowance.keys()) {
    if (!plan.monthlyIds.has(allowanceId)) byAllowance.delete(allowanceId);
  }
  return byAllowance;
}

/**
 * Each allowance's limit for a pay period: its own limit if set, otherwise the default.
 * Monthly allowances get their share of the month's amount (see shareForPaycheck).
 */
export function listLimitsForPeriod(
  limits: readonly LimitFields[],
  periodId: string,
  plan?: MonthlyPlan,
): Map<string, number> {
  const byAllowance = listOwnLimits(limits, periodId);
  if (!plan || plan.monthlyIds.size === 0) return byAllowance;
  for (const allowanceId of plan.monthlyIds) byAllowance.delete(allowanceId);
  const monthIds = listMonthPeriodIds(plan.periods, periodId);
  const index = Math.max(0, monthIds.indexOf(periodId));
  for (const [allowanceId, monthCents] of listMonthLimits(limits, periodId, plan)) {
    const paycheck = plan.paycheckById?.get(allowanceId) ?? 'split';
    byAllowance.set(allowanceId, shareForPaycheck(monthCents, monthIds.length, index, paycheck));
  }
  return byAllowance;
}

/** The total of every allowance's spending limit for a pay period, in cents. */
export function totalLimitsForPeriod(
  limits: readonly LimitFields[],
  periodId: string,
  plan?: MonthlyPlan,
): number {
  let total = 0;
  for (const amount of listLimitsForPeriod(limits, periodId, plan).values()) total += amount;
  return total;
}
