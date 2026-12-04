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
    expect(await database.purchases.get('p1')).toEqual({ id: 'p1', allowanceId: 'groceries' });
    expect(await database.spendingLimits.get('l1')).toEqual({ id: 'l1', allowanceId: 'groceries' });
    const [purchaseEntry, billEntry] = await database.outbox.orderBy('seq').toArray();
    expect(purchaseEntry?.after).toEqual({ id: 'p1', allowanceId: 'groceries' });
    expect(billEntry?.after).toEqual({ id: 'b1', categoryId: 'net' });
    expect(await database.allowances.count()).toBe(0);
    database.close();
  });
});
