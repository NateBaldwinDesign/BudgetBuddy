import type { Category, Purchase, SpendingLimit } from '../data/schemas';
import { listLimitsForPeriod } from './totalLimitsForPeriod';

export interface LimitSummary {
  categoryId: string;
  categoryName: string;
  /** null when the category has spending but no limit. */
  limitCents: number | null;
  usedCents: number;
}

interface SummarizeLimitsInput {
  categories: readonly Pick<Category, 'id' | 'name' | 'deleted'>[];
  limits: readonly Pick<SpendingLimit, 'categoryId' | 'amountCents' | 'periodId' | 'deleted'>[];
  purchases: readonly Pick<Purchase, 'categoryId' | 'amountCents' | 'periodId' | 'deleted'>[];
  periodId: string;
}

/**
 * Spending per category for one pay period: categories with a limit first, then categories
 * that have purchases but no limit. Each group is in alphabetical order.
 */
export function summarizeLimits({
  categories,
  limits,
  purchases,
  periodId,
}: SummarizeLimitsInput): LimitSummary[] {
  const limitByCategory = listLimitsForPeriod(limits, periodId);
  const usedByCategory = new Map<string, number>();
  for (const purchase of purchases) {
    if (purchase.deleted || purchase.periodId !== periodId) continue;
    usedByCategory.set(
      purchase.categoryId,
      (usedByCategory.get(purchase.categoryId) ?? 0) + purchase.amountCents,
    );
  }
  const nameOf = (id: string) => categories.find((category) => category.id === id)?.name ?? 'Other';
  const ids = new Set([...limitByCategory.keys(), ...usedByCategory.keys()]);
  return [...ids]
    .map((categoryId) => ({
      categoryId,
      categoryName: nameOf(categoryId),
      limitCents: limitByCategory.get(categoryId) ?? null,
      usedCents: usedByCategory.get(categoryId) ?? 0,
    }))
    .sort(
      (a, b) =>
        Number(a.limitCents === null) - Number(b.limitCents === null) ||
        a.categoryName.localeCompare(b.categoryName),
    );
}
