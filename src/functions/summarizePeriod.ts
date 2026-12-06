import type { BillOccurrence, IncomeEntry } from '../data/schemas';

export interface SummarizePeriodInput {
  income: readonly Pick<IncomeEntry, 'expectedCents' | 'actualCents' | 'isReceived'>[];
  occurrences: readonly (Pick<
    BillOccurrence,
    'itemId' | 'plannedAmountCents' | 'actualAmountCents' | 'isPaid'
  > &
    Partial<Pick<BillOccurrence, 'plannedPayoff'>>)[];
  /** Bills that are one-off planned expenses rather than regular bills. */
  plannedExpenseItemIds: ReadonlySet<string>;
  limitsTotalCents: number;
  /** Purchases this pay period that aren't in any allowance. */
  unassignedSpentCents: number;
  /** Spending beyond allowance limits this pay period. */
  overspentCents?: number;
}

export interface PeriodTotals {
  incomeIn: number;
  /** Part of money in that hasn't arrived yet (expected, not marked received). */
  incomeNotReceived: number;
  billsPlanned: number;
  billsPaid: number;
  plannedExpenses: number;
  limitsTotal: number;
  unassignedSpent: number;
  overspent: number;
  leftAfterBills: number;
  freeToSpend: number;
}

/** Totals for one pay period, in cents. Actual amounts replace planned ones once known. */
export function summarizePeriod({
  income,
  occurrences,
  plannedExpenseItemIds,
  limitsTotalCents,
  unassignedSpentCents,
  overspentCents = 0,
}: SummarizePeriodInput): PeriodTotals {
  const incomeIn = income.reduce(
    (sum, entry) => sum + (entry.actualCents ?? entry.expectedCents),
    0,
  );
  const incomeNotReceived = income.reduce((sum, entry) => {
    const amount = entry.actualCents ?? entry.expectedCents;
    return entry.isReceived || amount <= 0 ? sum : sum + amount;
  }, 0);
  let billsPlanned = 0;
  let billsPaid = 0;
  let plannedExpenses = 0;
  for (const occurrence of occurrences) {
    // Planned payoffs stay on the list but come from other money, not this paycheck.
    if (occurrence.plannedPayoff) continue;
    const amount = occurrence.actualAmountCents ?? occurrence.plannedAmountCents;
    if (plannedExpenseItemIds.has(occurrence.itemId)) plannedExpenses += amount;
    else billsPlanned += amount;
    if (occurrence.isPaid) billsPaid += amount;
  }
  const leftAfterBills = incomeIn - billsPlanned - plannedExpenses;
  return {
    incomeIn,
    incomeNotReceived,
    billsPlanned,
    billsPaid,
    plannedExpenses,
    limitsTotal: limitsTotalCents,
    unassignedSpent: unassignedSpentCents,
    overspent: overspentCents,
    leftAfterBills,
    freeToSpend: leftAfterBills - limitsTotalCents - unassignedSpentCents - overspentCents,
  };
}
