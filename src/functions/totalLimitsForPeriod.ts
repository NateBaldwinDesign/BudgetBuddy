import type { SpendingLimit } from '../data/schemas';

type LimitFields = Pick<SpendingLimit, 'categoryId' | 'amountCents' | 'periodId' | 'deleted'>;

/** Each category's limit for a pay period: its own limit if set, otherwise the default. */
export function listLimitsForPeriod(
  limits: readonly LimitFields[],
  periodId: string,
): Map<string, number> {
  const byCategory = new Map<string, number>();
  for (const limit of limits) {
    if (limit.deleted || limit.periodId !== null) continue;
    byCategory.set(limit.categoryId, limit.amountCents);
  }
  for (const limit of limits) {
    if (!limit.deleted && limit.periodId === periodId)
      byCategory.set(limit.categoryId, limit.amountCents);
  }
  return byCategory;
}

/** The total of every category's spending limit for a pay period, in cents. */
export function totalLimitsForPeriod(limits: readonly LimitFields[], periodId: string): number {
  let total = 0;
  for (const amount of listLimitsForPeriod(limits, periodId).values()) total += amount;
  return total;
}
