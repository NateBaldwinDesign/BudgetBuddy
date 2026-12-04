import { formatMoney } from './formatMoney';
import { formatDateRange, formatShortDate } from './formatShortDate';
import type { PlainDate } from './plainDate';
import type { LimitSummary } from './summarizeLimits';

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
}

const sum = (amounts: readonly number[]) => amounts.reduce((total, amount) => total + amount, 0);
const yesNo = (value: boolean) => (value ? 'Yes' : 'No');

/**
 * The rows of the read-only "This Pay Period" tab, laid out like our old pay-period tabs:
 * bills, money in, spending limits, then the bottom line.
 */
export function buildSummaryRows(input: SummaryInput): string[][] {
  const bills = [...input.bills].sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const income = [...input.income].sort((a, b) => a.date.localeCompare(b.date));
  const billsTotal = sum(bills.map((bill) => bill.amountCents));
  const incomeTotal = sum(income.map((entry) => entry.amountCents));
  const spentTotal = sum(input.limits.map((limit) => limit.usedCents));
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
    ['Money in', formatMoney(incomeTotal)],
    ['Bills', formatMoney(billsTotal)],
    ['Spent', formatMoney(spentTotal)],
    ['Left over', formatMoney(incomeTotal - billsTotal - spentTotal)],
  ];
}
