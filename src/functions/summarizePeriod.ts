import type { BillOccurrence, IncomeEntry } from '../data/schemas';

export interface SummarizePeriodInput {
  income: readonly Pick<IncomeEntry, 'expectedCents' | 'actualCents' | 'isReceived'>[];
  occurrences: readonly (Pick<
    BillOccurrence,
    'plannedAmountCents' | 'actualAmountCents' | 'isPaid'
  > &
    Partial<Pick<BillOccurrence, 'plannedPayoff'>>)[];
  /** Every allowance's amount for this pay period, added up. */
  allowancesCents: number;
  /** Spending beyond each allowance's amount, added up. */
  overagesCents: number;
  /** Purchases this pay period that aren't in any allowance. */
  nonBudgetSpendingCents: number;
  /** Money set aside for savings goals this pay period. */
  savingsCents?: number;
  /** Money set aside for mini budgets this pay period. */
  setAsideCents?: number;
  /** "From last paycheck" (below zero when it was short). */
  carryoverCents?: number;
  /** Balance correction: above zero when we have more than expected, below when less. */
  correctionCents?: number;
  savingsNotTransferredCents?: number;
  setAsideNotTransferredCents?: number;
  setAsideUntrackedCents?: number;
  miniBudgetSpendingCents?: number;
  releasedReserveCents?: number;
  accountingIssues?: readonly string[];
}

/** The lines at the top of a pay period, in cents. */
export interface PeriodTotals {
  incomeInCents: number;
  /** Part of money in that hasn't arrived yet (expected, not marked received). */
  incomeNotReceivedCents: number;
  carryoverCents: number;
  correctionCents: number;
  billsCents: number;
  allowancesCents: number;
  overagesCents: number;
  nonBudgetSpendingCents: number;
  savingsCents: number;
  setAsideCents: number;
  leftInPaycheckCents: number;
  /** Unpaid bills marked "planning to pay this off". */
  payoffCents: number;
  /** Left in paycheck if those payoffs happen and the payments aren't needed. */
  leftIfPaidOffCents: number;
  savingsNotTransferredCents?: number;
  setAsideNotTransferredCents?: number;
  setAsideUntrackedCents?: number;
  miniBudgetSpendingCents?: number;
  releasedReserveCents?: number;
  accountingIssues?: readonly string[];
}

/**
 * Money in + from last paycheck + correction − bills − allowances − overages − non-budget spending
 * − savings − set aside for mini budgets = left in paycheck.
 * Everything counts whether or not it's been received or paid. Actual amounts replace
 * expected/planned ones once known.
 */
export function summarizePeriod({
  income,
  occurrences,
  allowancesCents,
  overagesCents,
  nonBudgetSpendingCents,
  savingsCents = 0,
  setAsideCents = 0,
  carryoverCents = 0,
  correctionCents = 0,
  savingsNotTransferredCents,
  setAsideNotTransferredCents,
  setAsideUntrackedCents,
  miniBudgetSpendingCents = 0,
  releasedReserveCents = 0,
  accountingIssues,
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
  const payoffCents = occurrences.reduce(
    (sum, occurrence) =>
      occurrence.plannedPayoff && !occurrence.isPaid
        ? sum + (occurrence.actualAmountCents ?? occurrence.plannedAmountCents)
        : sum,
    0,
  );
  const leftInPaycheckCents =
    incomeInCents +
    carryoverCents +
    correctionCents -
    miniBudgetSpendingCents +
    releasedReserveCents -
    billsCents -
    allowancesCents -
    overagesCents -
    nonBudgetSpendingCents -
    savingsCents -
    setAsideCents;
  return {
    incomeInCents,
    incomeNotReceivedCents,
    carryoverCents,
    correctionCents,
    billsCents,
    allowancesCents,
    overagesCents,
    nonBudgetSpendingCents,
    savingsCents,
    setAsideCents,
    leftInPaycheckCents,
    payoffCents,
    leftIfPaidOffCents: leftInPaycheckCents + payoffCents,
    ...(savingsNotTransferredCents !== undefined && { savingsNotTransferredCents }),
    ...(setAsideNotTransferredCents !== undefined && { setAsideNotTransferredCents }),
    ...(setAsideUntrackedCents !== undefined && { setAsideUntrackedCents }),
    ...(miniBudgetSpendingCents > 0 && { miniBudgetSpendingCents }),
    ...(releasedReserveCents > 0 && { releasedReserveCents }),
    ...(accountingIssues && accountingIssues.length > 0 && { accountingIssues }),
  };
}
