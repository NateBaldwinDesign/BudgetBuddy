import { describe, expect, it } from 'vitest';
import { buildSummaryRows, type SummaryInput } from './buildSummaryRows';

const input: SummaryInput = {
  startDate: '2026-12-04',
  endDate: '2026-12-17',
  bills: [
    {
      dueDate: '2026-12-10',
      name: 'Phone',
      categoryName: 'Cellphones',
      amountCents: 9000,
      isAutoPay: true,
      isPaid: false,
    },
    {
      dueDate: '2026-12-05',
      name: 'Mortgage',
      categoryName: 'Misc',
      amountCents: 150000,
      isAutoPay: false,
      isPaid: true,
    },
  ],
  income: [{ date: '2026-12-04', name: 'Paycheck', amountCents: 320000, isReceived: true }],
  limits: [
    { allowanceId: 'g', allowanceName: 'Groceries', limitCents: 40000, usedCents: 12500 },
    { allowanceId: 'm', allowanceName: 'Misc', limitCents: null, usedCents: 2000 },
  ],
  totals: {
    incomeInCents: 320000,
    incomeNotReceivedCents: 0,
    carryoverCents: -1000,
    correctionCents: 0,
    billsCents: 159000,
    allowancesCents: 40000,
    overagesCents: 2000,
    nonBudgetSpendingCents: 3000,
    savingsCents: 2500,
    setAsideCents: 0,
    leftInPaycheckCents: 112500,
    payoffCents: 0,
    leftIfPaidOffCents: 112500,
  },
};

describe('buildSummaryRows', () => {
  it('shows mini budget purchases and releases separately, matching the app', () => {
    const rows = buildSummaryRows({
      ...input,
      totals: { ...input.totals, miniBudgetSpendingCents: 10000, releasedReserveCents: 5000 },
    });
    expect(rows).toContainEqual(['Mini budget purchases', '-$100.00']);
    expect(rows).toContainEqual(['Released reserve', '$50.00']);
  });
  it('refuses to publish an authoritative balance with unresolved source history', () => {
    expect(() =>
      buildSummaryRows({
        ...input,
        totals: {
          ...input.totals,
          accountingIssues: ['Funding needs its availability date reviewed.'],
        },
      }),
    ).toThrow(/needs your choice/i);
  });
  it('includes pending notes without changing the amount reserved', () => {
    const result = buildSummaryRows({
      ...input,
      totals: {
        ...input.totals,
        savingsNotTransferredCents: 2500,
        setAsideCents: 10000,
        setAsideNotTransferredCents: 5000,
      },
    });
    expect(result).toContainEqual(['Savings', '-$25.00']);
    expect(result).toContainEqual(['Includes $25.00 not transferred yet']);
    expect(result).toContainEqual(['Includes $50.00 not transferred yet']);
  });
  const rows = buildSummaryRows(input);
  const after = (title: string, count: number) => {
    const start = rows.findIndex((row) => row[0] === title);
    return rows.slice(start + 1, start + 1 + count);
  };

  it('starts with the pay period dates', () => {
    expect(rows[0]).toEqual(['Pay period Dec 4 – Dec 17']);
  });

  it('lists bills like our old sheets, by due date, with a total', () => {
    expect(after('Bills', 4)).toEqual([
      ['Due date', 'Auto-pay', 'Amount', 'Company', 'Category', 'Paid'],
      ['Dec 5', 'No', '$1,500.00', 'Mortgage', 'Misc', 'Paid'],
      ['Dec 10', 'Yes', '$90.00', 'Phone', 'Cellphones', 'Not paid'],
      ['Total', '', '$1,590.00', '', '', '1 of 2 paid'],
    ]);
  });

  it('lists money coming in with a total', () => {
    expect(after('Money in', 3)).toEqual([
      ['Date', 'From', 'Amount', 'Received'],
      ['Dec 4', 'Paycheck', '$3,200.00', 'Yes'],
      ['Total', '', '$3,200.00', ''],
    ]);
  });

  it('shows each spending limit and what is left of it', () => {
    expect(after('Everyday spending', 3)).toEqual([
      ['Allowance', 'Limit', 'Spent', 'Left'],
      ['Groceries', '$400.00', '$125.00', '$275.00'],
      ['Misc', 'No limit', '$20.00', ''],
    ]);
  });

  it('ends with the same bottom line as the app, skipping empty lines', () => {
    expect(after('Bottom line', 8)).toEqual([
      ['Money in', '$3,200.00'],
      ['From last paycheck', '-$10.00'],
      ['Bills', '-$1,590.00'],
      ['Allowances', '-$400.00'],
      ['Savings', '-$25.00'],
      ['Overages', '-$20.00'],
      ['Non-budget spending', '-$30.00'],
      ['Left in paycheck', '$1,125.00'],
    ]);
  });

  it('says so when a section is empty', () => {
    const empty = buildSummaryRows({ ...input, bills: [], income: [], limits: [] });
    const billsAt = empty.findIndex((row) => row[0] === 'Bills');
    expect(empty[billsAt + 1]).toEqual(['No bills this pay period.']);
    const limitsAt = empty.findIndex((row) => row[0] === 'Everyday spending');
    expect(empty[limitsAt + 1]).toEqual(['No everyday spending set.']);
  });
});
