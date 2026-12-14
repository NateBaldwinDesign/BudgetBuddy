import type { Allowance } from '../data/schemas';

/**
 * Purchases that count toward paychecks: everything except mini budget purchases, which are
 * paid from money already set aside and are tracked on the mini budget (decision 0043).
 */
export function withoutMiniBudgetPurchases<Row extends { allowanceId: string | null }>(
  purchases: readonly Row[],
  allowances: readonly Pick<Allowance, 'id' | 'kind'>[],
): Row[] {
  const miniBudgetIds = new Set(
    allowances.filter((allowance) => allowance.kind === 'miniBudget').map(({ id }) => id),
  );
  return purchases.filter(
    (purchase) => purchase.allowanceId === null || !miniBudgetIds.has(purchase.allowanceId),
  );
}
