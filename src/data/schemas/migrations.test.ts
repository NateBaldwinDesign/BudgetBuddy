import { describe, expect, it } from 'vitest';
import { migrateSnapshot, type Migrations } from './migrations';
import { SCHEMA_VERSION } from './version';

describe('migrateSnapshot', () => {
  it('returns data unchanged when already current', () => {
    const snapshot = { categories: [{ id: 'a', name: 'Gas' }] };
    expect(migrateSnapshot(snapshot, SCHEMA_VERSION)).toEqual(snapshot);
  });

  it('runs each migration in order from the saved version to the target', () => {
    const migrations: Migrations = {
      2: (data) => ({
        ...data,
        categories: (data.categories ?? []).map((row) => ({ ...row, archived: false })),
      }),
      3: (data) => ({
        ...data,
        categories: (data.categories ?? []).map((row) => ({
          ...row,
          name: String(row.name).toUpperCase(),
        })),
      }),
    };
    const v1 = { categories: [{ id: 'a', name: 'Gas' }] };
    expect(migrateSnapshot(v1, 1, { migrations, toVersion: 3 })).toEqual({
      categories: [{ id: 'a', name: 'GAS', archived: false }],
    });
    expect(migrateSnapshot(v1, 2, { migrations, toVersion: 3 })).toEqual({
      categories: [{ id: 'a', name: 'GAS' }],
    });
  });

  it('refuses data from a newer app version', () => {
    expect(() => migrateSnapshot({}, SCHEMA_VERSION + 1)).toThrow(/newer version/);
  });

  it('refuses when a migration step is missing', () => {
    expect(() => migrateSnapshot({}, 1, { migrations: {}, toVersion: 2 })).toThrow(/migration/);
  });
});

describe('version 2', () => {
  it('marks existing money locations as today’s balances (not a past paycheck)', () => {
    const v1 = { moneyLocations: [{ id: 'loc1', nickname: 'Cash', balanceCents: 500 }] };
    expect(migrateSnapshot(v1, 1, { toVersion: 2 }).moneyLocations).toEqual([
      { id: 'loc1', nickname: 'Cash', balanceCents: 500, periodId: null },
    ]);
  });
});

describe('version 3', () => {
  it('treats existing allowance categories as must-haves', () => {
    const v2 = { categories: [{ id: 'food', name: 'Groceries' }] };
    expect(migrateSnapshot(v2, 2, { toVersion: 3 }).categories).toEqual([
      { id: 'food', name: 'Groceries', flexible: false },
    ]);
  });

  it('version 4 splits allowances out of categories', () => {
    const meta = {
      updatedAt: '2026-11-01T00:00:00.000Z',
      updatedBy: 'nate@example.com',
      deleted: false,
    };
    const v3 = {
      categories: [
        { ...meta, id: 'groceries', name: 'Groceries', archived: false, flexible: true },
        { ...meta, id: 'internet', name: 'Internet', archived: false, flexible: false },
      ],
      purchases: [{ ...meta, id: 'p1', categoryId: 'groceries', amountCents: 500 }],
      spendingLimits: [{ ...meta, id: 'l1', categoryId: 'groceries', amountCents: 9000 }],
    };
    const v4 = migrateSnapshot(v3, 3, { toVersion: 4 });
    expect(v4.allowances).toEqual([
      {
        ...meta,
        id: 'groceries',
        name: 'Groceries',
        categoryId: 'groceries',
        flexible: true,
        archived: false,
      },
    ]);
    expect(v4.purchases).toEqual([
      { ...meta, id: 'p1', allowanceId: 'groceries', amountCents: 500 },
    ]);
    expect(v4.spendingLimits).toEqual([
      { ...meta, id: 'l1', allowanceId: 'groceries', amountCents: 9000 },
    ]);
    expect(v4.categories?.[0]).not.toHaveProperty('flexible');
  });
});

describe('version 5', () => {
  it('gives existing bills and debts an empty payment website', () => {
    const v5 = migrateSnapshot(
      { bills: [{ id: 'b1', name: 'Internet' }], debts: [{ id: 'd1', name: 'Car loan' }] },
      4,
      { toVersion: 5 },
    );
    expect(v5.bills).toEqual([{ id: 'b1', name: 'Internet', paymentUrl: '' }]);
    expect(v5.debts).toEqual([{ id: 'd1', name: 'Car loan', paymentUrl: '' }]);
  });
});

describe('version 6', () => {
  it('marks no bill as a planned payoff and counts every money location toward the budget', () => {
    const v6 = migrateSnapshot(
      {
        billOccurrences: [{ id: 'o1', name: 'Visa' }],
        moneyLocations: [{ id: 'm1', nickname: 'Checking', balanceCents: 100, periodId: null }],
        purchases: [{ id: 'p1', allowanceId: 'groceries', amountCents: 500 }],
      },
      5,
      { toVersion: 6 },
    );
    expect(v6.billOccurrences).toEqual([{ id: 'o1', name: 'Visa', plannedPayoff: false }]);
    expect(v6.moneyLocations).toEqual([
      {
        id: 'm1',
        nickname: 'Checking',
        balanceCents: 100,
        periodId: null,
        countsTowardBudget: true,
      },
    ]);
    expect(v6.purchases).toEqual([{ id: 'p1', allowanceId: 'groceries', amountCents: 500 }]);
  });
});

describe('version 7', () => {
  it('gives existing paychecks no corrected "From last paycheck" amount', () => {
    const v7 = migrateSnapshot({ payPeriods: [{ id: 'pay-1', status: 'open' }] }, 6, {
      toVersion: 7,
    });
    expect(v7.payPeriods).toEqual([{ id: 'pay-1', status: 'open', carryoverCents: null }]);
  });
});

describe('version 8', () => {
  it('keeps existing allowances per paycheck', () => {
    const v8 = migrateSnapshot({ allowances: [{ id: 'food', name: 'Groceries' }] }, 7, {
      toVersion: 8,
    });
    expect(v8.allowances).toEqual([{ id: 'food', name: 'Groceries', frequency: 'paycheck' }]);
  });
});

describe('version 9', () => {
  it('keeps existing monthly allowances split across the month', () => {
    const v9 = migrateSnapshot({ allowances: [{ id: 'food', frequency: 'month' }] }, 8, {
      toVersion: 9,
    });
    expect(v9.allowances).toEqual([{ id: 'food', frequency: 'month', monthPaycheck: 'split' }]);
  });
});

describe('version 10', () => {
  it('gives existing paychecks no balance correction', () => {
    const v10 = migrateSnapshot({ payPeriods: [{ id: 'dec4' }] }, 9, { toVersion: 10 });
    expect(v10.payPeriods).toEqual([{ id: 'dec4', balanceCorrectionCents: null }]);
  });
});

describe('version 11', () => {
  it('gives existing savings goals no regular amount, per paycheck', () => {
    const v11 = migrateSnapshot({ savingsGoals: [{ id: 'trip' }] }, 10, { toVersion: 11 });
    expect(v11.savingsGoals).toEqual([
      { id: 'trip', regularAmountCents: 0, frequency: 'paycheck', monthPaycheck: 'split' },
    ]);
  });
});

describe('version 12', () => {
  it('keeps existing allowances regular and purchases without a mini budget line', () => {
    const v12 = migrateSnapshot({ allowances: [{ id: 'food' }], purchases: [{ id: 'p1' }] }, 11, {
      toVersion: 12,
    });
    expect(v12.allowances).toEqual([
      {
        id: 'food',
        kind: 'regular',
        startDate: null,
        endDate: null,
        otherMoneyCents: 0,
        splitMode: 'dollars',
      },
    ]);
    expect(v12.purchases).toEqual([{ id: 'p1', miniBudgetLineId: null }]);
  });
});

describe('version 13', () => {
  it('gives existing purchases no merchant yet', () => {
    const v13 = migrateSnapshot({ purchases: [{ id: 'p1', note: 'Costco' }] }, 12, {
      toVersion: 13,
    });
    expect(v13.purchases).toEqual([{ id: 'p1', merchant: '', note: 'Costco' }]);
  });
});

describe('version 14', () => {
  it('leaves existing purchases unsplit', () => {
    const v14 = migrateSnapshot({ purchases: [{ id: 'p1' }] }, 13, { toVersion: 14 });
    expect(v14.purchases).toEqual([{ id: 'p1', splitId: null }]);
  });
});
describe('version 15', () => {
  it('adds no imaginary savings and marks legacy set-asides untracked without changing balances', () => {
    const snapshot = {
      savingsGoals: [{ id: 'trip', balanceCents: 5000 }],
      savingsActivity: [{ id: 'goal_trip_p1', amountCents: 1000 }],
      miniBudgetFunding: [{ id: 'fund1', amountCents: 2000 }],
    };
    expect(migrateSnapshot(snapshot, 14)).toEqual({
      ...snapshot,
      savingsPlans: [],
      miniBudgetFunding: [
        { id: 'fund1', amountCents: 2000, transferStatus: 'untracked', transferredCents: 0 },
      ],
    });
  });
});
