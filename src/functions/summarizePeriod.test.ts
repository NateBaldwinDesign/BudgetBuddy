import { describe, expect, it } from 'vitest';
import { summarizePeriod, type SummarizePeriodInput } from './summarizePeriod';

const bill = (planned: number, extra: { actual?: number; isPaid?: boolean } = {}) => ({
  plannedAmountCents: planned,
  actualAmountCents: extra.actual ?? null,
  isPaid: extra.isPaid ?? false,
});
const paycheck = (expected: number, extra: { actual?: number; isReceived?: boolean } = {}) => ({
  expectedCents: expected,
  actualCents: extra.actual ?? null,
  isReceived: extra.isReceived ?? false,
});
const input = (extra: Partial<SummarizePeriodInput> = {}): SummarizePeriodInput => ({
  income: [],
  occurrences: [],
  allowancesCents: 0,
  overagesCents: 0,
  nonBudgetSpendingCents: 0,
  ...extra,
});

describe('summarizePeriod', () => {
  it('deducts mini budget purchases once and credits explicit releases separately', () => {
    expect(
      summarizePeriod(
        input({
          income: [paycheck(50000)],
          miniBudgetSpendingCents: 10000,
          setAsideCents: 20000,
          releasedReserveCents: 5000,
        }),
      ),
    ).toMatchObject({
      miniBudgetSpendingCents: 10000,
      releasedReserveCents: 5000,
      leftInPaycheckCents: 25000,
    });
  });
  it('money in − bills − allowances − overages − non-budget spending = left in paycheck', () => {
    expect(
      summarizePeriod(
        input({
          income: [paycheck(320000, { isReceived: true })],
          occurrences: [bill(120000)],
          allowancesCents: 50000,
          overagesCents: 16300,
          nonBudgetSpendingCents: 4500,
        }),
      ),
    ).toEqual({
      incomeInCents: 320000,
      incomeNotReceivedCents: 0,
      carryoverCents: 0,
      correctionCents: 0,
      billsCents: 120000,
      allowancesCents: 50000,
      overagesCents: 16300,
      nonBudgetSpendingCents: 4500,
      savingsCents: 0,
      setAsideCents: 0,
      leftInPaycheckCents: 129200,
      payoffCents: 0,
      leftIfPaidOffCents: 129200,
    });
  });

  it('takes money set aside for savings goals out of what’s left', () => {
    const totals = summarizePeriod(
      input({ income: [paycheck(320000)], occurrences: [bill(120000)], savingsCents: 20000 }),
    );
    expect(totals).toMatchObject({ savingsCents: 20000, leftInPaycheckCents: 180000 });
  });

  it('takes money set aside for mini budgets out of what’s left', () => {
    const totals = summarizePeriod(
      input({ income: [paycheck(320000)], occurrences: [bill(120000)], setAsideCents: 20000 }),
    );
    expect(totals).toMatchObject({ setAsideCents: 20000, leftInPaycheckCents: 180000 });
  });

  it('counts all money in, received or not, and notes what hasn’t arrived', () => {
    const totals = summarizePeriod(
      input({
        income: [
          paycheck(320000),
          paycheck(5000, { actual: 5200, isReceived: true }),
          paycheck(10000),
          paycheck(-3000),
        ],
      }),
    );
    expect(totals.incomeInCents).toBe(332200);
    expect(totals.incomeNotReceivedCents).toBe(330000);
  });

  it('counts every bill, paid or not, using the actual amount once known', () => {
    const totals = summarizePeriod(
      input({ occurrences: [bill(7500, { actual: 8200, isPaid: true }), bill(1000)] }),
    );
    expect(totals.billsCents).toBe(9200);
  });

  it('counts bills planned to be paid off like any other bill', () => {
    const payoff = { ...bill(90000), plannedPayoff: true };
    const totals = summarizePeriod(input({ occurrences: [bill(5000), payoff] }));
    expect(totals.billsCents).toBe(95000);
  });

  it('adds unpaid payoff bills back for "if debts are paid off"', () => {
    const payoff = { ...bill(90000, { actual: 80000 }), plannedPayoff: true };
    const paidPayoff = { ...bill(3000, { isPaid: true }), plannedPayoff: true };
    const totals = summarizePeriod(
      input({ income: [paycheck(100000)], occurrences: [bill(5000), payoff, paidPayoff] }),
    );
    expect(totals.leftInPaycheckCents).toBe(12000);
    expect(totals.payoffCents).toBe(80000);
    expect(totals.leftIfPaidOffCents).toBe(92000);
  });

  it('goes below $0 when more goes out than comes in', () => {
    const totals = summarizePeriod(input({ occurrences: [bill(5000)], allowancesCents: 1000 }));
    expect(totals.leftInPaycheckCents).toBe(-6000);
  });

  it('adds what came over from the last paycheck, even when it was short', () => {
    expect(summarizePeriod(input({ carryoverCents: 2500 })).leftInPaycheckCents).toBe(2500);
    expect(summarizePeriod(input({ carryoverCents: -2500 })).leftInPaycheckCents).toBe(-2500);
  });

  it('adds a balance correction, more or less than expected', () => {
    expect(summarizePeriod(input({ correctionCents: 4000 })).leftInPaycheckCents).toBe(4000);
    const less = summarizePeriod(input({ correctionCents: -4000 }));
    expect(less.leftInPaycheckCents).toBe(-4000);
    expect(less.correctionCents).toBe(-4000);
  });
});
