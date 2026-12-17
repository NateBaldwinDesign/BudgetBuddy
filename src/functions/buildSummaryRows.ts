import { formatMoney } from './formatMoney';
import { formatDateRange, formatShortDate } from './formatShortDate';
import type { PlainDate } from './plainDate';
import type { LimitSummary } from './summarizeLimits';
import type { PeriodTotals } from './summarizePeriod';

export interface SummaryInput {
  startDate: PlainDate;
  endDate: PlainDate;
  bills: readonly {
    dueDate: PlainDate;
    name: string;
    categoryName: string;
    amountCents: number;
    isAutoPay: boolean;
    isPaid: boolean;
  }[];
  income: readonly { date: PlainDate; name: string; amountCents: number; isReceived: boolean }[];
  limits: readonly LimitSummary[];
  /** The same totals the Paycheck screen shows, so "Left in paycheck" matches the app. */
  totals: PeriodTotals;
}

const sum = (amounts: readonly number[]) => amounts.reduce((total, amount) => total + amount, 0);
const yesNo = (value: boolean) => (value ? 'Yes' : 'No');

/**
 * The rows of the read-only "This Pay Period" tab, laid out like our old pay-period tabs:
 * bills, money in, spending limits, then the bottom line.
 */
export function buildSummaryRows(input: SummaryInput): string[][] {
  if ((input.totals.accountingIssues?.length ?? 0) > 0)
    throw new Error(`A mini budget needs your choice: ${input.totals.accountingIssues?.join(' ')}`);
  const bills = [...input.bills].sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const income = [...input.income].sort((a, b) => a.date.localeCompare(b.date));
  const billsTotal = sum(bills.map((bill) => bill.amountCents));
  const incomeTotal = sum(income.map((entry) => entry.amountCents));
  const paidCount = bills.filter((bill) => bill.isPaid).length;

  const billRows =
    bills.length === 0
      ? [['No bills this pay period.']]
      : [
          ['Due date', 'Auto-pay', 'Amount', 'Company', 'Category', 'Paid'],
          ...bills.map((bill) => [
            formatShortDate(bill.dueDate),
            yesNo(bill.isAutoPay),
            formatMoney(bill.amountCents),
            bill.name,
            bill.categoryName,
            bill.isPaid ? 'Paid' : 'Not paid',
          ]),
          ['Total', '', formatMoney(billsTotal), '', '', `${paidCount} of ${bills.length} paid`],
        ];
  const incomeRows =
    income.length === 0
      ? [['No money in yet.']]
      : [
          ['Date', 'From', 'Amount', 'Received'],
          ...income.map((entry) => [
            formatShortDate(entry.date),
            entry.name,
            formatMoney(entry.amountCents),
            yesNo(entry.isReceived),
          ]),
          ['Total', '', formatMoney(incomeTotal), ''],
        ];
  const limitRows =
    input.limits.length === 0
      ? [['No everyday spending set.']]
      : [
          ['Allowance', 'Limit', 'Spent', 'Left'],
          ...input.limits.map((limit) =>
            limit.limitCents === null
              ? [limit.allowanceName, 'No limit', formatMoney(limit.usedCents), '']
              : [
                  limit.allowanceName,
                  formatMoney(limit.limitCents),
                  formatMoney(limit.usedCents),
                  formatMoney(limit.limitCents - limit.usedCents),
                ],
          ),
        ];

  return [
    [`Pay period ${formatDateRange(input.startDate, input.endDate)}`],
    [],
    ['Bills'],
    ...billRows,
    [],
    ['Money in'],
    ...incomeRows,
    [],
    ['Everyday spending'],
    ...limitRows,
    [],
    ['Bottom line'],
    ...bottomLine(input.totals),
  ];
}

/** Same lines, labels, and order as the Paycheck screen's summary; empty lines are left out. */
function bottomLine(totals: PeriodTotals): string[][] {
  const lines: [string, number, boolean][] = [
    ['Money in', totals.incomeInCents, true],
    ['From last paycheck', totals.carryoverCents, totals.carryoverCents !== 0],
    ['Bills', -totals.billsCents, true],
    ['Allowances', -totals.allowancesCents, true],
    ['Savings', -totals.savingsCents, totals.savingsCents > 0],
    ['Set aside', -totals.setAsideCents, totals.setAsideCents > 0],
    ['Overages', -totals.overagesCents, totals.overagesCents > 0],
    [
      'Mini budget purchases',
      -(totals.miniBudgetSpendingCents ?? 0),
      (totals.miniBudgetSpendingCents ?? 0) > 0,
    ],
    ['Non-budget spending', -totals.nonBudgetSpendingCents, totals.nonBudgetSpendingCents > 0],
    ['Balance correction', totals.correctionCents, totals.correctionCents !== 0],
    ['Released reserve', totals.releasedReserveCents ?? 0, (totals.releasedReserveCents ?? 0) > 0],
    ['Left in paycheck', totals.leftInPaycheckCents, true],
  ];
  return lines
    .filter(([, , isShown]) => isShown)
    .flatMap(([label, cents]) => {
      const rows = [[label, formatMoney(cents)]];
      const pending =
        label === 'Money in'
          ? totals.incomeNotReceivedCents
          : label === 'Savings'
            ? (totals.savingsNotTransferredCents ?? 0)
            : label === 'Set aside'
              ? (totals.setAsideNotTransferredCents ?? 0)
              : 0;
      if (pending > 0)
        rows.push([
          `Includes ${formatMoney(pending)} not ${label === 'Money in' ? 'received' : 'transferred'} yet`,
        ]);
      if (label === 'Set aside' && (totals.setAsideUntrackedCents ?? 0) > 0)
        rows.push([
          `Transfer status needs checking for ${formatMoney(totals.setAsideUntrackedCents ?? 0)}`,
        ]);
      return rows;
    });
}
