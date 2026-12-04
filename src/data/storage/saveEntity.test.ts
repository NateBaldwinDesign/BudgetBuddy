import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BudgetDatabase } from './database';
import { removeEntity, saveEntity } from './saveEntity';

let database: BudgetDatabase;
const options = () => ({
  database,
  userEmail: 'nate@example.com',
  now: new Date('2026-12-04T10:00:00Z'),
});

beforeEach(() => {
  database = new BudgetDatabase(`test-${crypto.randomUUID()}`);
});
afterEach(async () => {
  await database.delete();
});

describe('saveEntity', () => {
  it('writes the row and queues an outbox entry with before and after', async () => {
    const saved = await saveEntity('categories', { id: 'cat1', name: 'Gas' }, options());

    expect(saved).toEqual({
      id: 'cat1',
      name: 'Gas',
      archived: false,
      flexible: false,
      deleted: false,
      updatedAt: '2026-12-04T10:00:00.000Z',
      updatedBy: 'nate@example.com',
    });
    expect(await database.categories.get('cat1')).toEqual(saved);
    const outbox = await database.outbox.toArray();
    expect(outbox).toHaveLength(1);
    expect(outbox[0]).toMatchObject({
      entity: 'categories',
      entityId: 'cat1',
      before: null,
      after: saved,
    });
  });

  it('keeps the first "before" when an item is edited again before syncing', async () => {
    const first = await saveEntity('categories', { id: 'cat1', name: 'Gas' }, options());
    await database.outbox.clear();
    await saveEntity('categories', { ...first, name: 'Fuel' }, options());
    const second = await saveEntity('categories', { ...first, name: 'Gasoline' }, options());

    const outbox = await database.outbox.toArray();
    expect(outbox).toHaveLength(1);
    expect(outbox[0]?.before).toEqual(first);
    expect(outbox[0]?.after).toEqual(second);
  });

  it('rejects invalid data and writes nothing', async () => {
    await expect(saveEntity('categories', { id: 'cat1', name: '' }, options())).rejects.toThrow();
    expect(await database.categories.count()).toBe(0);
    expect(await database.outbox.count()).toBe(0);
  });

  it('soft-deletes so the removal can sync', async () => {
    await saveEntity('categories', { id: 'cat1', name: 'Gas' }, options());
    await removeEntity('categories', 'cat1', options());
    expect(await database.categories.get('cat1')).toMatchObject({ deleted: true });
    expect((await database.outbox.toArray())[0]?.after).toMatchObject({ deleted: true });
  });
});
