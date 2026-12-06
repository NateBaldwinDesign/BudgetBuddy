import type { Allowance, Purchase, SpendingLimit } from '../data/schemas';
import { listLimitsForPeriod } from './totalLimitsForPeriod';

export interface LimitSummary {
  allowanceId: string;
  allowanceName: string;
  /** null when the allowance has spending but no limit. */
  limitCents: number | null;
  usedCents: number;
}

interface SummarizeLimitsInput {
  allowances: readonly Pick<Allowance, 'id' | 'name' | 'deleted'>[];
  limits: readonly Pick<SpendingLimit, 'allowanceId' | 'amountCents' | 'periodId' | 'deleted'>[];
  purchases: readonly Pick<Purchase, 'allowanceId' | 'amountCents' | 'periodId' | 'deleted'>[];
  periodId: string;
}

/**
 * Spending per allowance for one pay period: allowances with a limit first, then allowances
 * that have purchases but no limit. Each group is in alphabetical order.
 */
export function summarizeLimits({
  allowances,
  limits,
  purchases,
  periodId,
}: SummarizeLimitsInput): LimitSummary[] {
  const limitByAllowance = listLimitsForPeriod(limits, periodId);
  const usedByAllowance = new Map<string, number>();
  for (const purchase of purchases) {
    if (purchase.deleted || purchase.periodId !== periodId || !purchase.allowanceId) continue;
    usedByAllowance.set(
      purchase.allowanceId,
      (usedByAllowance.get(purchase.allowanceId) ?? 0) + purchase.amountCents,
    );
  }
  const nameOf = (id: string) =>
    allowances.find((allowance) => allowance.id === id)?.name ?? 'Other';
  const ids = new Set([...limitByAllowance.keys(), ...usedByAllowance.keys()]);
  return [...ids]
    .map((allowanceId) => ({
      allowanceId,
      allowanceName: nameOf(allowanceId),
      limitCents: limitByAllowance.get(allowanceId) ?? null,
      usedCents: usedByAllowance.get(allowanceId) ?? 0,
    }))
    .sort(
      (a, b) =>
        Number(a.limitCents === null) - Number(b.limitCents === null) ||
        a.allowanceName.localeCompare(b.allowanceName),
    );
}
