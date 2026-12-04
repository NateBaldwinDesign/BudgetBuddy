import type { SpendingLimit } from '../data/schemas';

type LimitFields = Pick<SpendingLimit, 'allowanceId' | 'amountCents' | 'periodId' | 'deleted'>;

/** Each allowance's limit for a pay period: its own limit if set, otherwise the default. */
export function listLimitsForPeriod(
  limits: readonly LimitFields[],
  periodId: string,
): Map<string, number> {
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

/** The total of every allowance's spending limit for a pay period, in cents. */
export function totalLimitsForPeriod(limits: readonly LimitFields[], periodId: string): number {
  let total = 0;
  for (const amount of listLimitsForPeriod(limits, periodId).values()) total += amount;
  return total;
}
