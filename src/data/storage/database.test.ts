import Dexie from 'dexie';
import { afterEach, describe, expect, it } from 'vitest';
import { BudgetDatabase } from './database';

const name = `test-${crypto.randomUUID()}`;
afterEach(async () => {
  await Dexie.delete(name);
});

describe('BudgetDatabase upgrade to version 2', () => {
  it('moves purchases, limits, and waiting changes from categoryId to allowanceId', async () => {
    const old = new Dexie(name);
    old.version(1).stores({
      purchases: 'id, periodId, categoryId',
      spendingLimits: 'id, categoryId, periodId',
      outbox: '++seq, [entity+entityId]',
    });

    await old.table('purchases').put({ id: 'p1', categoryId: 'groceries' });
    await old.table('spendingLimits').put({ id: 'l1', categoryId: 'groceries' });
    await old.table('outbox').bulkPut([
      {
        entity: 'purchases',
        entityId: 'p1',
        before: null,
        after: { id: 'p1', categoryId: 'groceries' },
      },
      { entity: 'bills', entityId: 'b1', before: null, after: { id: 'b1', categoryId: 'net' } },
    ]);
    old.close();

    const database = new BudgetDatabase(name);
    expect(await database.purchases.get('p1')).toEqual({
      id: 'p1',
      allowanceId: 'groceries',
      allowanceCoverage: null,
    });
    expect(await database.spendingLimits.get('l1')).toEqual({ id: 'l1', allowanceId: 'groceries' });
    const [purchaseEntry, billEntry] = await database.outbox.orderBy('seq').toArray();
    expect(purchaseEntry?.after).toEqual({ id: 'p1', allowanceId: 'groceries' });
    expect(billEntry?.after).toEqual({ id: 'b1', categoryId: 'net' });
    expect(await database.allowances.count()).toBe(0);
    database.close();
  });
});

describe('BudgetDatabase upgrade to version 6', () => {
  it('creates an empty command table and preserves financial values and both queued edit sides', async () => {
    const old = new Dexie(name);
    old.version(5).stores({
      purchases: 'id, periodId, allowanceId',
      allowances: 'id',
      outbox: '++seq, [entity+entityId]',
    });
    const legacy = {
      id: 'purchase1',
      amountCents: 300,
      date: '2026-12-01',
      periodId: 'p1',
      updatedAt: '2026-12-01T00:00:00.000Z',
      updatedBy: 'nate@example.com',
      deleted: false,
    };
    const covered = {
      ...legacy,
      id: 'purchase2',
      allowanceCoverage: {
        changeId: 'change1',
        windowId: 'window1',
        coveredCents: 100,
        directCents: 200,
      },
    };
    const allowance = { id: 'food', monthPaycheck: 'first' };
    const queued = {
      seq: 1,
      entity: 'purchases',
      entityId: 'purchase1',
      before: { ...legacy, amountCents: 200 },
      after: legacy,
      createdAt: legacy.updatedAt,
    };
    await old.table('purchases').bulkPut([legacy, covered]);
    await old.table('allowances').put(allowance);
    await old.table('outbox').put(queued);
    old.close();
    const database = new BudgetDatabase(name);
    try {
      expect(await database.allowanceFundingChanges.count()).toBe(0);
      expect(database.verno).toBe(6);
      expect(await database.purchases.get(legacy.id)).toEqual({
        ...legacy,
        allowanceCoverage: null,
      });
      expect(await database.purchases.get(covered.id)).toEqual(covered);
      expect(await database.allowances.get(allowance.id)).toEqual(allowance);
      expect(await database.outbox.toArray()).toEqual([queued]);
      const command = {
        id: 'change1',
        updatedAt: legacy.updatedAt,
        updatedBy: legacy.updatedBy,
        deleted: false,
        proposal: {
          destinationPeriodId: 'p2',
          effectiveDate: '2026-12-18',
          scope: 'once' as const,
          placement: 'second' as const,
          entries: [
            {
              allowanceId: 'food',
              windowId: 'window1',
              month: '2026-12',
              sourcePeriodId: 'p1',
              amountCents: 300,
              protectedCents: 100,
              movableCents: 200,
              legacyPaycheck: 'first' as const,
              parentChangeId: null,
              purchases: [],
            },
          ],
          resolves: [],
        },
      };
      await database.entityTable('allowanceFundingChanges').put(command);
      expect(await database.allowanceFundingChanges.get(command.id)).toEqual(command);
    } finally {
      database.close();
    }
  });
});

describe('BudgetDatabase upgrade to version 4', () => {
  it('adds savings plans and marks old funding and queued changes untracked', async () => {
    const old = new Dexie(name);
    old.version(3).stores({
      miniBudgetFunding: 'id, allowanceId, periodId',
      outbox: '++seq, [entity+entityId]',
    });
    await old.table('miniBudgetFunding').put({ id: 'fund1', amountCents: 2000 });
    await old.table('outbox').put({
      entity: 'miniBudgetFunding',
      entityId: 'fund1',
      before: { id: 'fund1', amountCents: 1000 },
      after: { id: 'fund1', amountCents: 2000 },
    });
    old.close();
    const database = new BudgetDatabase(name);
    expect(await database.savingsPlans.count()).toBe(0);
    expect(await database.miniBudgetFunding.get('fund1')).toMatchObject({
      transferStatus: 'untracked',
    });
    expect(await database.outbox.toArray()).toEqual([
      expect.objectContaining({
        before: expect.objectContaining({
          id: 'fund1',
          amountCents: 1000,
          transferStatus: 'untracked',
          transferredCents: 0,
        }),
        after: expect.objectContaining({
          id: 'fund1',
          amountCents: 2000,
          transferStatus: 'untracked',
          transferredCents: 0,
        }),
      }),
    ]);
    database.close();
  });
});

describe('BudgetDatabase upgrade to version 5', () => {
  it('migrates both outbox sides independently and preserves the legacy scalar and balances', async () => {
    const old = new Dexie(name);
    old.version(4).stores({
      allowances: 'id',
      miniBudgetLines: 'id',
      miniBudgetFunding: 'id',
      savingsActivity: 'id',
      outbox: '++seq, [entity+entityId]',
    });
    await old.table('allowances').put({ id: 'mini', kind: 'miniBudget', otherMoneyCents: 700 });
    await old.table('miniBudgetLines').put({
      id: 'line',
      allowanceId: 'mini',
      groupId: 'group',
      name: 'Gifts',
      plannedCents: 1000,
      deleted: false,
      updatedAt: '2026-12-01T00:00:00.000Z',
      updatedBy: '',
    });
    await old
      .table('miniBudgetFunding')
      .put({ id: 'fund', source: 'savings', goalId: 'goal', amountCents: 2000 });
    await old
      .table('savingsActivity')
      .put({ id: 'fund', goalId: 'goal', amountCents: -1000, date: '2026-12-01' });
    await old.table('outbox').put({
      entity: 'miniBudgetFunding',
      entityId: 'fund',
      before: { id: 'fund', source: 'savings', goalId: 'goal', amountCents: 1000 },
      after: { id: 'fund', source: 'savings', goalId: 'goal', amountCents: 2000 },
    });
    old.close();
    const database = new BudgetDatabase(name);
    expect(await database.allowances.get('mini')).toMatchObject({
      spendingTargetCents: 1000,
      otherMoneyCents: 700,
    });
    expect(await database.miniBudgetSavingsLinks.count()).toBe(0);
    expect(await database.miniBudgetReleases.count()).toBe(0);
    expect(await database.miniBudgetFunding.count()).toBe(1);
    expect((await database.outbox.toArray())[0]).toMatchObject({
      before: { amountCents: 1000, availableDate: '2026-12-01', migrationState: 'ready' },
      after: { amountCents: 2000, availableDate: null, migrationState: 'needsAvailability' },
    });
    expect(await database.savingsActivity.get('fund')).toMatchObject({ amountCents: -1000 });
    database.close();
  });
});
