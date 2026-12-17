import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BudgetDatabase, type ConflictRecord } from '../storage/database';
import { resolveConflict } from './resolveConflict';
import { reconcileMiniBudgetSavingsAfterValidation } from '../stores/entityStores';

vi.mock('../stores/entityStores', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../stores/entityStores')>()),
  reconcileMiniBudgetSavingsAfterValidation: vi.fn(() => Promise.resolve()),
}));

let database: BudgetDatabase;
const conflict: ConflictRecord = {
  id: 'categories_cat1_name',
  entity: 'categories',
  entityId: 'cat1',
  itemName: 'Gasoline',
  field: 'name',
  ourValue: 'Fuel',
  theirValue: 'Gasoline',
  theirUpdatedBy: 'wife@example.com',
  detectedAt: '2026-12-04T10:00:00.000Z',
};

beforeEach(async () => {
  vi.clearAllMocks();
  database = new BudgetDatabase(`test-${crypto.randomUUID()}`);
  await database.categories.put({
    id: 'cat1',
    name: 'Gasoline',
    archived: false,
    deleted: false,
    updatedAt: '2026-12-04T09:00:00.000Z',
    updatedBy: 'wife@example.com',
  });
  await database.conflicts.put(conflict);
});
afterEach(async () => {
  await database.delete();
});

describe('resolveConflict', () => {
  it('reconciles only after the last source conflict is resolved', async () => {
    const sourceConflict = {
      ...conflict,
      id: 'miniBudgetFunding_fund_amountCents',
      entity: 'miniBudgetFunding' as const,
      entityId: 'fund',
      field: 'amountCents',
    };
    await database.conflicts.put(sourceConflict);
    await resolveConflict(sourceConflict, 'theirs', { database });
    expect(reconcileMiniBudgetSavingsAfterValidation).not.toHaveBeenCalled();
    await database.conflicts.put(sourceConflict);
    await database.conflicts.delete(conflict.id);
    await resolveConflict(sourceConflict, 'theirs', { database });
    expect(reconcileMiniBudgetSavingsAfterValidation).toHaveBeenCalledWith(database);
  });
  it('"Keep theirs" just clears the question; nothing else changes', async () => {
    await resolveConflict(conflict, 'theirs', { database, userEmail: 'nate@example.com' });

    expect(await database.conflicts.count()).toBe(0);
    expect(await database.outbox.count()).toBe(0);
    expect(await database.categories.get('cat1')).toMatchObject({ name: 'Gasoline' });
  });

  it('"Keep mine" saves our value as a normal change so it syncs', async () => {
    await resolveConflict(conflict, 'mine', { database, userEmail: 'nate@example.com' });

    expect(await database.conflicts.count()).toBe(0);
    expect(await database.categories.get('cat1')).toMatchObject({
      name: 'Fuel',
      updatedBy: 'nate@example.com',
    });
    expect(await database.outbox.count()).toBe(1);
  });
});
