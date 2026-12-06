import type { BillOccurrence, IncomeEntry } from '../data/schemas';

export interface SummarizePeriodInput {
  income: readonly Pick<IncomeEntry, 'expectedCents' | 'actualCents' | 'isReceived'>[];
  occurrences: readonly Pick<BillOccurrence, 'plannedAmountCents' | 'actualAmountCents'>[];
  /** Every allowance's amount for this pay period, added up. */
  allowancesCents: number;
  /** Spending beyond each allowance's amount, added up. */
  overagesCents: number;
  /** Purchases this pay period that aren't in any allowance. */
  nonBudgetSpendingCents: number;
}

/** The lines at the top of a pay period, in cents. */
export interface PeriodTotals {
  incomeInCents: number;
  /** Part of money in that hasn't arrived yet (expected, not marked received). */
  incomeNotReceivedCents: number;
  billsCents: number;
  allowancesCents: number;
  overagesCents: number;
  nonBudgetSpendingCents: number;
  leftInPaycheckCents: number;
}

/**
 * Money in − bills − allowances − overages − non-budget spending = left in paycheck.
 * Everything counts whether or not it's been received or paid. Actual amounts replace
 * expected/planned ones once known.
 */
export function summarizePeriod({
  income,
  occurrences,
  allowancesCents,
  overagesCents,
  nonBudgetSpendingCents,
}: SummarizePeriodInput): PeriodTotals {
  let incomeInCents = 0;
  let incomeNotReceivedCents = 0;
  for (const entry of income) {
    const amount = entry.actualCents ?? entry.expectedCents;
    incomeInCents += amount;
    if (!entry.isReceived && amount > 0) incomeNotReceivedCents += amount;
  }
  const billsCents = occurrences.reduce(
    (sum, occurrence) => sum + (occurrence.actualAmountCents ?? occurrence.plannedAmountCents),
    0,
  );
  return {
    incomeInCents,
    incomeNotReceivedCents,
    billsCents,
    allowancesCents,
    overagesCents,
    nonBudgetSpendingCents,
    leftInPaycheckCents:
      incomeInCents - billsCents - allowancesCents - overagesCents - nonBudgetSpendingCents,
  };
}
