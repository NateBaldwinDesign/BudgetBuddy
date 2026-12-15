import type { Purchase } from '../data/schemas';
import { matchesSearch } from './matchesSearch';

/** The allowance filter value for purchases with no allowance (non-budget spending). */
export const NO_ALLOWANCE = 'none';
export const NON_BUDGET_LABEL = 'Non-budget spending';

export interface PurchaseFilters {
  search: string;
  /** An allowance id, "all", or NO_ALLOWANCE. */
  allowanceId: string;
}

export const NO_PURCHASE_FILTERS: PurchaseFilters = { search: '', allowanceId: 'all' };

/** The purchases that match the search box (where, note, or allowance) and the chosen allowance. */
export function filterPurchases<Row extends Pick<Purchase, 'merchant' | 'note' | 'allowanceId'>>(
  purchases: readonly Row[],
  { search, allowanceId }: PurchaseFilters,
  allowanceName: (allowanceId: string) => string | undefined,
): Row[] {
  return purchases.filter((purchase) => {
    if (allowanceId === NO_ALLOWANCE && purchase.allowanceId !== null) return false;
    if (
      allowanceId !== 'all' &&
      allowanceId !== NO_ALLOWANCE &&
      purchase.allowanceId !== allowanceId
    )
      return false;
    const allowanceLabel =
      purchase.allowanceId === null ? NON_BUDGET_LABEL : allowanceName(purchase.allowanceId);
    return matchesSearch(search, [purchase.merchant, purchase.note, allowanceLabel]);
  });
}
