import type { Purchase } from '../data/schemas';
import { isFundingManaged, resolveAllowanceFunding } from './resolveAllowanceFunding';
import {
  hasUntrackedAllowanceFunding,
  listAllowancePeriodIds,
  paycheckFor,
  type MonthlyPlan,
} from './monthlyAllowances';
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

function findFundingOverrideCents(
  limits: readonly LimitFields[],
  allowanceId: string,
  sourcePeriodId: string | undefined,
): number | undefined {
  let amountCents: number | undefined;
  for (const limit of limits) {
    if (!limit.deleted && limit.allowanceId === allowanceId && limit.periodId === sourcePeriodId)
      amountCents = limit.amountCents;
  }
  return amountCents;
}

/** Allowance IDs whose earlier second-paycheck funding needs a confirmed tracking start date. */
export function listMonthlyAllowanceHistoryIssues(
  limits: readonly LimitFields[],
  purchases: readonly PurchaseFields[],
  periodId: string,
  plan: MonthlyPlan,
): string[] {
  if (plan.trackingStartDate) return [];
  const period = plan.periods.find((row) => row.id === periodId);
  if (!period) return [];
  const spending = sumSpendingByAllowance(purchases, new Set([periodId]));
  const monthLimits = listMonthLimits(limits, periodId, plan);
  const issues: string[] = [];
  for (const allowanceId of plan.monthlyIds) {
    if (
      plan.fundingChanges?.length &&
      isFundingManaged(
        resolveAllowanceFunding(limits, plan.purchases ?? [], plan),
        plan,
        allowanceId,
        periodId,
      )
    )
      continue;
    if (
      paycheckFor(plan, allowanceId) !== 'second' ||
      (spending.get(allowanceId) ?? 0) <= 0 ||
      hasUntrackedAllowanceFunding(plan, periodId, allowanceId)
    )
      continue;
    const sourceId = listAllowancePeriodIds(plan.periods, periodId, 'second')[0];
    const source = plan.periods.find((row) => row.id === sourceId);
    if (!source || source.startDate >= period.startDate) continue;
    const plannedFunding =
      findFundingOverrideCents(limits, allowanceId, sourceId) ?? monthLimits.get(allowanceId) ?? 0;
    if (plannedFunding > 0) issues.push(allowanceId);
  }
  return issues;
}

/**
 * How much was spent beyond each allowance's limit in a pay period, added up, in cents.
 * An allowance with no limit counts as $0, so all of its spending is over. A monthly
 * allowance's overage lands in the paycheck whose spending went past its allowance period's limit
 * (see listAllowancePeriodIds). Without tracked second-paycheck funding, the tracked paycheck
 * covers its actual spending instead of drawing on an unrecorded reserve.
 */
export function totalOverspentForPeriod(
  limits: readonly LimitFields[],
  purchases: readonly PurchaseFields[],
  periodId: string,
  plan?: MonthlyPlan,
): number {
  const monthlyIds = plan?.monthlyIds ?? new Set<string>();
  const limitByAllowance = listLimitsForPeriod(limits, periodId, plan);
  const spending = sumSpendingByAllowance(purchases, new Set([periodId]));
  let total = 0;
  for (const [allowanceId, used] of spending) {
    if (monthlyIds.has(allowanceId)) continue;
    total += Math.max(0, used - (limitByAllowance.get(allowanceId) ?? 0));
  }
  if (!plan || monthlyIds.size === 0) return total;

  const monthLimits = listMonthLimits(limits, periodId, plan);
  const funding = plan.fundingChanges?.length
    ? resolveAllowanceFunding(limits, plan.purchases ?? [], plan)
    : undefined;
  for (const allowanceId of monthlyIds) {
    if (funding && isFundingManaged(funding, plan, allowanceId, periodId)) {
      total += funding.periods.get(periodId)?.direct.get(allowanceId) ?? 0;
      continue;
    }
    const paycheck = paycheckFor(plan, allowanceId);
    const ids = listAllowancePeriodIds(plan.periods, periodId, paycheck);
    const fundingOverrideCents =
      paycheck === 'second' ? findFundingOverrideCents(limits, allowanceId, ids[0]) : undefined;
    // The funding paycheck's explicit zero must not be replaced by the global monthly target.
    if (fundingOverrideCents === 0 || hasUntrackedAllowanceFunding(plan, periodId, allowanceId)) {
      total += Math.max(0, spending.get(allowanceId) ?? 0);
      continue;
    }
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
