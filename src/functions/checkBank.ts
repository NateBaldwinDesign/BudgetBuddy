import type { BillOccurrence, MoneyLocation } from '../data/schemas';
import type { LimitSummary } from './summarizeLimits';

export interface BankCheck {
  /** What's in the places we count. */
  bankCents: number;
  unpaidBillsCents: number;
  /** Allowance money not spent yet (overspent allowances count as nothing left). */
  allowanceLeftCents: number;
  /** Positive = extra we can budget; negative = how far behind we are. */
  differenceCents: number;
}

interface CheckBankInput {
  locations: readonly Pick<
    MoneyLocation,
    'balanceCents' | 'periodId' | 'countsTowardBudget' | 'deleted'
  >[];
  occurrences: readonly Pick<
    BillOccurrence,
    'plannedAmountCents' | 'actualAmountCents' | 'isPaid' | 'plannedPayoff' | 'deleted'
  >[];
  limits: readonly Pick<LimitSummary, 'limitCents' | 'usedCents'>[];
}

/**
 * Compares what's in the bank now with what this paycheck still needs (unpaid bills and
 * allowance money left). Money not received yet is left out because it isn't in the bank.
 * Returns null when no places are counted.
 */
export function checkBank({ locations, occurrences, limits }: CheckBankInput): BankCheck | null {
  const counted = locations.filter(
    (location) => !location.deleted && location.periodId === null && location.countsTowardBudget,
  );
  if (counted.length === 0) return null;
  const bankCents = counted.reduce((sum, location) => sum + location.balanceCents, 0);
  const unpaidBillsCents = occurrences.reduce(
    (sum, occurrence) =>
      occurrence.deleted || occurrence.isPaid || occurrence.plannedPayoff
        ? sum
        : sum + (occurrence.actualAmountCents ?? occurrence.plannedAmountCents),
    0,
  );
  const allowanceLeftCents = limits.reduce(
    (sum, limit) =>
      limit.limitCents === null ? sum : sum + Math.max(0, limit.limitCents - limit.usedCents),
    0,
  );
  return {
    bankCents,
    unpaidBillsCents,
    allowanceLeftCents,
    differenceCents: bankCents - unpaidBillsCents - allowanceLeftCents,
  };
}
