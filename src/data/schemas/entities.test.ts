import { describe, expect, it } from 'vitest';
import {
  AllowanceSchema,
  BillOccurrenceSchema,
  BillSchema,
  CategorySchema,
  DebtSchema,
  ENTITY_SCHEMAS,
  MiniBudgetFundingSchema,
  MiniBudgetLineSchema,
  MoneyLocationSchema,
  PurchaseSchema,
  SavingsPlanSchema,
  ScheduleSchema,
} from './index';

const base = {
  id: 'abc123',
  updatedAt: '2026-12-04T10:00:00.000Z',
  updatedBy: 'nate@example.com',
  deleted: false,
};

describe('ScheduleSchema', () => {
  it.each([
    { kind: 'interval', every: 2, unit: 'week', startDate: '2026-12-04' },
    { kind: 'monthlyOnDay', day: 31 },
    { kind: 'monthlyOnWeekday', weekday: 5, week: 1 },
    { kind: 'monthlyOnWeekday', weekday: 1, week: -1 },
    { kind: 'everyFewMonths', months: 3, startDate: '2027-01-15' },
    { kind: 'everyFewMonths', months: 2, startDate: '2027-01-15' },
    { kind: 'everyFewMonths', months: 5, startDate: '2027-01-15' },
    { kind: 'once', date: '2027-03-01' },
  ])('accepts %o', (schedule) => {
    expect(ScheduleSchema.safeParse(schedule).success).toBe(true);
  });

  it.each([
    { kind: 'interval', every: 0, unit: 'week', startDate: '2026-12-04' },
    { kind: 'monthlyOnDay', day: 32 },
    { kind: 'monthlyOnWeekday', weekday: 7, week: 1 },
    { kind: 'everyFewMonths', months: 0, startDate: '2027-01-15' },
    { kind: 'everyFewMonths', months: 13, startDate: '2027-01-15' },
    { kind: 'everyFewMonths', months: 1.5, startDate: '2027-01-15' },
    { kind: 'once', date: '2027-02-30' },
    { kind: 'sometimes' },
  ])('rejects %o', (schedule) => {
    expect(ScheduleSchema.safeParse(schedule).success).toBe(false);
  });
});

describe('entity schemas', () => {
  it('accepts a valid category and fills defaults', () => {
    const result = CategorySchema.parse({ ...base, name: ' Groceries ' });
    expect(result).toMatchObject({ name: 'Groceries', archived: false });
  });

  it('accepts an allowance with no category and fills defaults', () => {
    expect(AllowanceSchema.parse({ ...base, name: 'Date nights' })).toMatchObject({
      name: 'Date nights',
      categoryId: null,
      flexible: false,
      archived: false,
    });
  });

  it('accepts a valid bill', () => {
    const bill = {
      ...base,
      name: 'Rocky Mountain Power',
      type: 'bill',
      categoryId: 'cat1',
      amountCents: 12000,
      amountKind: 'estimated',
      autoPay: true,
      graceDays: 5,
      schedule: { kind: 'monthlyOnDay', day: 21 },
    };
    expect(BillSchema.safeParse(bill).success).toBe(true);
  });

  it.each([
    ['money as dollars with cents', { amountCents: 120.5 }],
    ['negative grace days', { graceDays: -1 }],
    ['an empty name', { name: '  ' }],
    ['an unknown type', { type: 'loan' }],
  ])('rejects a bill with %s', (_label, change) => {
    const bill = {
      ...base,
      name: 'Internet',
      type: 'bill',
      categoryId: 'cat1',
      amountCents: 7000,
      amountKind: 'fixed',
      autoPay: false,
      graceDays: 0,
      schedule: { kind: 'monthlyOnDay', day: 1 },
      ...change,
    };
    expect(BillSchema.safeParse(bill).success).toBe(false);
  });

  it('accepts a debt with balance, APR, and payments', () => {
    const debt = {
      ...base,
      name: 'Car loan',
      categoryId: 'cat2',
      amountKind: 'fixed',
      autoPay: true,
      graceDays: 10,
      schedule: { kind: 'monthlyOnDay', day: 15 },
      balanceCents: 1250000,
      aprPercent: 6.9,
      minimumPaymentCents: 34100,
      plannedPaymentCents: 40000,
    };
    expect(DebtSchema.safeParse(debt).success).toBe(true);
    expect(DebtSchema.safeParse({ ...debt, aprPercent: -1 }).success).toBe(false);
  });

  it('accepts a moved occurrence and rejects a bad due date', () => {
    const occurrence = {
      ...base,
      id: 'bill1_2026-12-05',
      itemId: 'bill1',
      itemKind: 'bill',
      name: 'Internet',
      categoryId: 'cat1',
      dueDate: '2026-12-08',
      originalDueDate: '2026-12-05',
      periodId: 'p1',
      plannedAmountCents: 7000,
    };
    const parsed = BillOccurrenceSchema.parse(occurrence);
    expect(parsed).toMatchObject({
      isPaid: false,
      actualAmountCents: null,
      locked: false,
      plannedPayoff: false,
    });
    expect(BillOccurrenceSchema.safeParse({ ...occurrence, dueDate: '12/08/2026' }).success).toBe(
      false,
    );
  });

  it('requires purchases to have a positive amount', () => {
    const purchase = {
      ...base,
      date: '2026-12-05',
      allowanceId: 'groceries',
      periodId: 'p1',
      amountCents: 4512,
    };
    expect(PurchaseSchema.safeParse(purchase).success).toBe(true);
    expect(PurchaseSchema.safeParse({ ...purchase, amountCents: 0 }).success).toBe(false);
  });

  it('allows a purchase with no allowance (an unassigned expense)', () => {
    const purchase = { ...base, date: '2026-12-05', periodId: 'p1', amountCents: 4512 };
    expect(PurchaseSchema.parse(purchase).allowanceId).toBeNull();
  });

  it('counts a money location toward the budget unless told otherwise', () => {
    expect(
      MoneyLocationSchema.parse({ ...base, nickname: 'Checking', balanceCents: 100 })
        .countsTowardBudget,
    ).toBe(true);
  });

  it('treats existing allowances as regular allowances, not mini budgets', () => {
    expect(AllowanceSchema.parse({ ...base, name: 'Groceries' })).toMatchObject({
      kind: 'regular',
      startDate: null,
      endDate: null,
      otherMoneyCents: 0,
      splitMode: 'dollars',
    });
  });

  it('gives purchases no mini budget line unless set', () => {
    expect(
      PurchaseSchema.parse({ ...base, date: '2026-12-04', amountCents: 500, periodId: 'p1' })
        .miniBudgetLineId,
    ).toBeNull();
  });

  it.each([
    ['paycheck', { periodId: 'p1', goalId: null }],
    ['savings', { periodId: null, goalId: 'g1' }],
  ])('accepts %s funding', (source, extra) => {
    expect(
      MiniBudgetFundingSchema.safeParse({
        ...base,
        allowanceId: 'x',
        source,
        amountCents: 100,
        ...extra,
      }).success,
    ).toBe(true);
  });

  it('rejects paycheck funding without a paycheck and savings funding without a goal', () => {
    const fund = { ...base, allowanceId: 'x', amountCents: 100, periodId: null, goalId: null };
    expect(MiniBudgetFundingSchema.safeParse({ ...fund, source: 'paycheck' }).success).toBe(false);
    expect(MiniBudgetFundingSchema.safeParse({ ...fund, source: 'savings' }).success).toBe(false);
  });

  it('rejects a mini budget line with a negative planned amount', () => {
    expect(
      MiniBudgetLineSchema.safeParse({
        ...base,
        allowanceId: 'x',
        groupId: 'g',
        name: 'Ava',
        plannedCents: -1,
      }).success,
    ).toBe(false);
  });

  it('has a schema for every stored entity', () => {
    expect(Object.keys(ENTITY_SCHEMAS).sort()).toEqual(
      [
        'allowances',
        'billOccurrences',
        'bills',
        'categories',
        'debts',
        'incomeEntries',
        'incomeSources',
        'miniBudgetFunding',
        'miniBudgetGroups',
        'miniBudgetLines',
        'miniBudgetReleases',
        'miniBudgetSavingsLinks',
        'moneyLocations',
        'payPeriods',
        'purchases',
        'savingsActivity',
        'savingsGoals',
        'savingsPlans',
        'settings',
        'spendingLimits',
      ].sort(),
    );
  });

  it('accepts a zero recurring override but rejects invalid savings plan money or dates', () => {
    const plan = { ...base, goalId: 'trip', periodId: 'p1', amountCents: 0, date: '2026-12-04' };
    expect(SavingsPlanSchema.safeParse(plan).success).toBe(true);
    expect(SavingsPlanSchema.safeParse({ ...plan, amountCents: -1 }).success).toBe(false);
    expect(SavingsPlanSchema.safeParse({ ...plan, transferredCents: -1 }).success).toBe(false);
    expect(SavingsPlanSchema.safeParse({ ...plan, date: '2026-02-30' }).success).toBe(false);
  });
});
