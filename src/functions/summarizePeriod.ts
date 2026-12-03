import type { BillOccurrence, IncomeEntry } from '../data/schemas';

export interface SummarizePeriodInput {
  income: readonly Pick<IncomeEntry, 'expectedCents' | 'actualCents'>[];
  occurrences: readonly Pick<
    BillOccurrence,
    'itemId' | 'plannedAmountCents' | 'actualAmountCents' | 'isPaid'
  >[];
  /** Bills that are one-off planned expenses rather than regular bills. */
  plannedExpenseItemIds: ReadonlySet<string>;
  limitsTotalCents: number;
}

export interface PeriodTotals {
  incomeIn: number;
  billsPlanned: number;
  billsPaid: number;
  plannedExpenses: number;
  limitsTotal: number;
  leftAfterBills: number;
  freeToSpend: number;
}

/** Totals for one pay period, in cents. Actual amounts replace planned ones once known. */
export function summarizePeriod({
  income,
  occurrences,
  plannedExpenseItemIds,
  limitsTotalCents,
}: SummarizePeriodInput): PeriodTotals {
  const incomeIn = income.reduce(
    (sum, entry) => sum + (entry.actualCents ?? entry.expectedCents),
    0,
  );
  let billsPlanned = 0;
  let billsPaid = 0;
  let plannedExpenses = 0;
  for (const occurrence of occurrences) {
    const amount = occurrence.actualAmountCents ?? occurrence.plannedAmountCents;
    if (plannedExpenseItemIds.has(occurrence.itemId)) plannedExpenses += amount;
    else billsPlanned += amount;
    if (occurrence.isPaid) billsPaid += amount;
  }
  const leftAfterBills = incomeIn - billsPlanned - plannedExpenses;
  return {
    incomeIn,
    billsPlanned,
    billsPaid,
    plannedExpenses,
    limitsTotal: limitsTotalCents,
    leftAfterBills,
    freeToSpend: leftAfterBills - limitsTotalCents,
  };
}
