import type { Allowance } from '../data/schemas';
import {
  formatMonthName,
  isChosenPaycheck,
  listMonthPeriodIds,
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
  /** Set for monthly allowances: the limit and spending are for this whole month. */
  monthLabel?: string;
}

interface SummarizeLimitsInput {
  allowances: readonly Pick<Allowance, 'id' | 'name' | 'deleted'>[];
  limits: readonly LimitFields[];
  purchases: readonly PurchaseFields[];
  periodId: string;
  plan?: MonthlyPlan;
}

/**
 * Spending per allowance for one pay period (or its whole month, for monthly allowances):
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
  const monthUsed = plan
    ? sumSpendingByAllowance(purchases, new Set(listMonthPeriodIds(plan.periods, periodId)))
    : new Map<string, number>();
  const monthLabel = plan ? formatMonthName(plan.periods, periodId) : '';

  const nameOf = (id: string) =>
    allowances.find((allowance) => allowance.id === id)?.name ?? 'Other';
  const ids = new Set([...limitByAllowance.keys(), ...usedByAllowance.keys()]);
  const monthPeriodIds = plan ? listMonthPeriodIds(plan.periods, periodId) : [periodId];
  const index = Math.max(0, monthPeriodIds.indexOf(periodId));
  // A "first"/"second" paycheck allowance shows on other paychecks only while they have purchases for it.
  const usedHere = sumSpendingByAllowance(purchases, new Set([periodId]));
  const monthIds = new Set(
    [...monthLimits.keys(), ...monthUsed.keys()].filter(
      (id) =>
        monthlyIds.has(id) &&
        (isChosenPaycheck(monthPeriodIds.length, index, plan?.paycheckById?.get(id) ?? 'split') ||
          usedHere.has(id)),
    ),
  );
  return [
    ...[...ids].map((allowanceId) => ({
      allowanceId,
      allowanceName: nameOf(allowanceId),
      limitCents: limitByAllowance.get(allowanceId) ?? null,
      usedCents: usedByAllowance.get(allowanceId) ?? 0,
    })),
    ...[...monthIds].map((allowanceId) => ({
      allowanceId,
      allowanceName: nameOf(allowanceId),
      limitCents: monthLimits.get(allowanceId) ?? null,
      usedCents: monthUsed.get(allowanceId) ?? 0,
      monthLabel,
    })),
  ].sort(
    (a, b) =>
      Number(a.limitCents === null) - Number(b.limitCents === null) ||
      a.allowanceName.localeCompare(b.allowanceName),
  );
}
