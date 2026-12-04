import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BudgetDatabase, type ConflictRecord } from '../storage/database';
import { resolveConflict } from './resolveConflict';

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
  database = new BudgetDatabase(`test-${crypto.randomUUID()}`);
  await database.categories.put({
    id: 'cat1',
    name: 'Gasoline',
    archived: false,
    flexible: false,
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
