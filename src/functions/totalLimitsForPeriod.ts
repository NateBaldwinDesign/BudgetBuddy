import type { SpendingLimit } from '../data/schemas';
import { isFundingManaged, resolveAllowanceFunding } from './resolveAllowanceFunding';
import {
  allowanceMonthStartId,
  listMonthPeriodIds,
  paycheckFor,
  shareForPaycheck,
  type MonthlyPlan,
} from './monthlyAllowances';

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
 * Monthly allowances' amounts for the allowance period this paycheck is in. A "this month
 * only" amount is stored on the first paycheck of the month the allowance period started in.
 */
export function listMonthLimits(
  limits: readonly LimitFields[],
  periodId: string,
  plan: MonthlyPlan,
): Map<string, number> {
  const byAllowance = new Map<string, number>();
  const ownByStartId = new Map<string, Map<string, number>>();
  for (const allowanceId of plan.monthlyIds) {
    const startId = allowanceMonthStartId(plan.periods, periodId, paycheckFor(plan, allowanceId));
    const own = ownByStartId.get(startId) ?? listOwnLimits(limits, startId);
    ownByStartId.set(startId, own);
    const amount = own.get(allowanceId);
    if (amount !== undefined) byAllowance.set(allowanceId, amount);
  }
  if (plan.fundingChanges?.length) {
    const funding = resolveAllowanceFunding(limits, plan.purchases ?? [], plan);
    const date = plan.periods.find((period) => period.id === periodId)?.startDate;
    for (const allowanceId of plan.monthlyIds) {
      if (!isFundingManaged(funding, plan, allowanceId, periodId)) continue;
      const window = funding.windows.find(
        (row) =>
          row.allowanceId === allowanceId &&
          date &&
          row.startDate <= date &&
          (!row.nextDate || date < row.nextDate),
      );
      byAllowance.set(allowanceId, window?.amountCents ?? 0);
    }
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
    const paycheck = paycheckFor(plan, allowanceId);
    byAllowance.set(allowanceId, shareForPaycheck(monthCents, monthIds.length, index, paycheck));
  }
  if (plan.fundingChanges?.length) {
    const funding = resolveAllowanceFunding(limits, plan.purchases ?? [], plan);
    for (const allowanceId of plan.monthlyIds) {
      if (isFundingManaged(funding, plan, allowanceId, periodId))
        byAllowance.set(
          allowanceId,
          funding.periods.get(periodId)?.deductions.get(allowanceId) ?? 0,
        );
    }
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
