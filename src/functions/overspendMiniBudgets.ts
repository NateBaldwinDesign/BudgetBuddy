import type { Allowance, MiniBudgetFunding, Purchase } from '../data/schemas';

export interface OverspendMiniBudgetsInput {
  allowances: readonly Pick<Allowance, 'id' | 'kind' | 'otherMoneyCents' | 'deleted'>[];
  funding: readonly Pick<MiniBudgetFunding, 'allowanceId' | 'amountCents' | 'deleted'>[];
  purchases: readonly Pick<
    Purchase,
    'id' | 'date' | 'periodId' | 'amountCents' | 'allowanceId' | 'deleted'
  >[];
}

/**
 * Mini budget spending beyond the money added to it, by paycheck id, in cents (decision 0051).
 * Purchases are taken in date order; the part that goes past the money in lands on the paycheck
 * that purchase is in, like going over an allowance.
 */
export function overspendMiniBudgets({
  allowances,
  funding,
  purchases,
}: OverspendMiniBudgetsInput): Map<string, number> {
  const overByPeriod = new Map<string, number>();
  for (const budget of allowances) {
    if (budget.kind !== 'miniBudget' || budget.deleted) continue;
    const moneyInCents =
      budget.otherMoneyCents +
      funding
        .filter((row) => !row.deleted && row.allowanceId === budget.id)
        .reduce((sum, row) => sum + row.amountCents, 0);
    const own = purchases
      .filter((row) => !row.deleted && row.allowanceId === budget.id)
      .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
    let spentCents = 0;
    for (const row of own) {
      const overBefore = Math.max(0, spentCents - moneyInCents);
      spentCents += row.amountCents;
      const overCents = Math.max(0, spentCents - moneyInCents) - overBefore;
      if (overCents > 0) {
        overByPeriod.set(row.periodId, (overByPeriod.get(row.periodId) ?? 0) + overCents);
      }
    }
  }
  return overByPeriod;
}
