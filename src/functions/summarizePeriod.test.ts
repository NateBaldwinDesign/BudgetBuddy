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
        { expectedCents: 320000, actualCents: null, isReceived: true },
        { expectedCents: 0, actualCents: 5000, isReceived: true },
      ],
      occurrences: [bill(7500), bill(20000, { itemId: 'gift' })],
      plannedExpenseItemIds: new Set(['gift']),
      unassignedSpentCents: 0,
      limitsTotalCents: 50000,
    });
    expect(summary).toEqual({
      incomeIn: 325000,
      incomeNotReceived: 0,
      billsPlanned: 7500,
      billsPaid: 0,
      plannedExpenses: 20000,
      limitsTotal: 50000,
      unassignedSpent: 0,
      overspent: 0,
      leftAfterBills: 297500,
      freeToSpend: 247500,
    });
  });

  it('uses the actual amount instead of the planned one once it is known', () => {
    const summary = summarizePeriod({
      income: [{ expectedCents: 10000, actualCents: null, isReceived: true }],
      occurrences: [bill(7500, { actual: 8200, isPaid: true }), bill(1000)],
      plannedExpenseItemIds: new Set(),
      unassignedSpentCents: 0,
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
      unassignedSpentCents: 0,
      limitsTotalCents: 1000,
    });
    expect(summary.leftAfterBills).toBe(-5000);
    expect(summary.freeToSpend).toBe(-6000);
  });

  it('adds up money that is expected but not received yet (ignoring shortfalls)', () => {
    const summary = summarizePeriod({
      income: [
        { expectedCents: 320000, actualCents: null, isReceived: false },
        { expectedCents: 5000, actualCents: 5200, isReceived: true },
        { expectedCents: 10000, actualCents: null, isReceived: false },
        { expectedCents: -3000, actualCents: null, isReceived: false },
      ],
      occurrences: [],
      plannedExpenseItemIds: new Set(),
      unassignedSpentCents: 0,
      limitsTotalCents: 0,
    });
    expect(summary.incomeNotReceived).toBe(330000);
  });

  it('takes spending with no allowance out of what is free to spend', () => {
    const summary = summarizePeriod({
      income: [{ expectedCents: 100000, actualCents: null, isReceived: true }],
      occurrences: [bill(20000)],
      plannedExpenseItemIds: new Set(),
      limitsTotalCents: 30000,
      unassignedSpentCents: 4500,
    });
    expect(summary.unassignedSpent).toBe(4500);
    expect(summary.leftAfterBills).toBe(80000);
    expect(summary.freeToSpend).toBe(45500);
  });

  it('takes spending over an allowance out of what is free to spend', () => {
    const summary = summarizePeriod({
      income: [{ expectedCents: 100000, actualCents: null, isReceived: true }],
      occurrences: [bill(20000)],
      plannedExpenseItemIds: new Set(),
      limitsTotalCents: 30000,
      unassignedSpentCents: 0,
      overspentCents: 16300,
    });
    expect(summary.overspent).toBe(16300);
    expect(summary.freeToSpend).toBe(33700);
  });

  it('leaves out bills planned to be paid off this paycheck', () => {
    const summary = summarizePeriod({
      income: [],
      occurrences: [bill(5000), { ...bill(90000, { isPaid: true }), plannedPayoff: true }],
      plannedExpenseItemIds: new Set(),
      limitsTotalCents: 0,
      unassignedSpentCents: 0,
    });
    expect(summary.billsPlanned).toBe(5000);
    expect(summary.billsPaid).toBe(0);
  });
});
