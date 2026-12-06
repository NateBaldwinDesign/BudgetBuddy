import type { Purchase, SpendingLimit } from '../data/schemas';
import { listLimitsForPeriod } from './totalLimitsForPeriod';

/**
 * How much was spent beyond each allowance's limit in a pay period, added up, in cents.
 * An allowance with no limit counts as $0, so all of its spending is over.
 */
export function totalOverspentForPeriod(
  limits: readonly Pick<SpendingLimit, 'allowanceId' | 'amountCents' | 'periodId' | 'deleted'>[],
  purchases: readonly Pick<Purchase, 'allowanceId' | 'amountCents' | 'periodId' | 'deleted'>[],
  periodId: string,
): number {
  const limitByAllowance = listLimitsForPeriod(limits, periodId);
  const usedByAllowance = new Map<string, number>();
  for (const purchase of purchases) {
    if (purchase.deleted || purchase.periodId !== periodId || !purchase.allowanceId) continue;
    usedByAllowance.set(
      purchase.allowanceId,
      (usedByAllowance.get(purchase.allowanceId) ?? 0) + purchase.amountCents,
    );
  }
  let total = 0;
  for (const [allowanceId, used] of usedByAllowance) {
    total += Math.max(0, used - (limitByAllowance.get(allowanceId) ?? 0));
  }
  return total;
}
