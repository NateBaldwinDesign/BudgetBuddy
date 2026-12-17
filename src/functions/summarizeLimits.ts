import type { Allowance } from '../data/schemas';
import {
  formatAllowancePeriodLabel,
  isChosenPaycheck,
  listAllowancePeriodIds,
  listMonthPeriodIds,
  paycheckFor,
  type MonthlyPlan,
} from './monthlyAllowances';
import { listLimitsForPeriod, listMonthLimits, type LimitFields } from './totalLimitsForPeriod';
import { sumSpendingByAllowance, type PurchaseFields } from './totalOverspentForPeriod';

export interface LimitSummary {
  allowanceId: string;
  allowanceName: string;
  /** null when the allowance has spending but no limit. */
  limitCents: number | null;
  usedCents: number;
  /**
   * Set for monthly allowances: the limit and spending are for this whole allowance period,
   * e.g. "December", or "Dec 19 – Jan 15" for a 2nd-paycheck allowance.
   */
  monthLabel?: string;
  /** True when monthLabel is a date range rather than a month name. */
  isDateRange?: boolean;
}

interface SummarizeLimitsInput {
  allowances: readonly Pick<Allowance, 'id' | 'name' | 'deleted'>[];
  limits: readonly LimitFields[];
  purchases: readonly PurchaseFields[];
  periodId: string;
  plan?: MonthlyPlan;
}

/**
 * Spending per allowance for one pay period (or its whole allowance period, for monthly
 * allowances):
 * allowances with a limit first, then allowances that have purchases but no limit.
 * Each group is in alphabetical order.
 */
export function summarizeLimits({
  allowances,
  limits,
  purchases,
  periodId,
  plan,
}: SummarizeLimitsInput): LimitSummary[] {
  const monthlyIds = plan?.monthlyIds ?? new Set<string>();
  const limitByAllowance = listLimitsForPeriod(limits, periodId, plan);
  const usedByAllowance = sumSpendingByAllowance(purchases, new Set([periodId]));
  for (const allowanceId of monthlyIds) {
    limitByAllowance.delete(allowanceId);
    usedByAllowance.delete(allowanceId);
  }
  const monthLimits = plan ? listMonthLimits(limits, periodId, plan) : new Map<string, number>();
  const monthUsed = new Map<string, number>();
  for (const allowanceId of monthlyIds) {
    if (!plan) break;
    const ids = listAllowancePeriodIds(plan.periods, periodId, paycheckFor(plan, allowanceId));
    const used = sumSpendingByAllowance(purchases, new Set(ids)).get(allowanceId);
    if (used !== undefined) monthUsed.set(allowanceId, used);
  }

  const nameOf = (id: string) =>
    allowances.find((allowance) => allowance.id === id)?.name ?? 'Other';
  const ids = new Set([...limitByAllowance.keys(), ...usedByAllowance.keys()]);
  const monthPeriodIds = plan ? listMonthPeriodIds(plan.periods, periodId) : [periodId];
  const index = Math.max(0, monthPeriodIds.indexOf(periodId));
  // A "first"/"second" paycheck allowance shows on other paychecks only while they have purchases for it.
  const usedHere = sumSpendingByAllowance(purchases, new Set([periodId]));
  const monthIds = [...monthlyIds].filter(
    (id) =>
      (monthLimits.has(id) || monthUsed.has(id)) &&
      (isChosenPaycheck(monthPeriodIds.length, index, plan ? paycheckFor(plan, id) : 'split') ||
        usedHere.has(id)),
  );
  return [
    ...[...ids].map((allowanceId) => ({
      allowanceId,
      allowanceName: nameOf(allowanceId),
      limitCents: limitByAllowance.get(allowanceId) ?? null,
      usedCents: usedByAllowance.get(allowanceId) ?? 0,
    })),
    ...monthIds.map((allowanceId) => {
      const paycheck = plan ? paycheckFor(plan, allowanceId) : 'split';
      return {
        allowanceId,
        allowanceName: nameOf(allowanceId),
        limitCents: monthLimits.get(allowanceId) ?? null,
        usedCents: monthUsed.get(allowanceId) ?? 0,
        monthLabel: plan ? formatAllowancePeriodLabel(plan.periods, periodId, paycheck) : '',
        ...(paycheck === 'second' && { isDateRange: true }),
      };
    }),
  ].sort(
    (a, b) =>
      Number(a.limitCents === null) - Number(b.limitCents === null) ||
      a.allowanceName.localeCompare(b.allowanceName),
  );
}
