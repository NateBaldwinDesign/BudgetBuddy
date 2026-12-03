import { describe, expect, it } from 'vitest';
import { summarizePeriod } from './summarizePeriod';

const bill = (
  planned: number,
  extra: { actual?: number; isPaid?: boolean; itemId?: string } = {},
) => ({
  itemId: extra.itemId ?? 'net',
  plannedAmountCents: planned,
  actualAmountCents: extra.actual ?? null,
  isPaid: extra.isPaid ?? false,
});

describe('summarizePeriod', () => {
  it('adds up income, bills, planned expenses, and limits', () => {
    const summary = summarizePeriod({
      income: [
        { expectedCents: 320000, actualCents: null },
        { expectedCents: 0, actualCents: 5000 },
      ],
      occurrences: [bill(7500), bill(20000, { itemId: 'gift' })],
      plannedExpenseItemIds: new Set(['gift']),
      limitsTotalCents: 50000,
    });
    expect(summary).toEqual({
      incomeIn: 325000,
      billsPlanned: 7500,
      billsPaid: 0,
      plannedExpenses: 20000,
      limitsTotal: 50000,
      leftAfterBills: 297500,
      freeToSpend: 247500,
    });
  });

  it('uses the actual amount instead of the planned one once it is known', () => {
    const summary = summarizePeriod({
      income: [{ expectedCents: 10000, actualCents: null }],
      occurrences: [bill(7500, { actual: 8200, isPaid: true }), bill(1000)],
      plannedExpenseItemIds: new Set(),
      limitsTotalCents: 0,
    });
    expect(summary.billsPlanned).toBe(9200);
    expect(summary.billsPaid).toBe(8200);
    expect(summary.leftAfterBills).toBe(800);
  });

  it('goes negative when bills are more than the money coming in', () => {
    const summary = summarizePeriod({
      income: [],
      occurrences: [bill(5000)],
      plannedExpenseItemIds: new Set(),
      limitsTotalCents: 1000,
    });
    expect(summary.leftAfterBills).toBe(-5000);
    expect(summary.freeToSpend).toBe(-6000);
  });
});
