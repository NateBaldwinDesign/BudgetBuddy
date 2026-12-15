import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BudgetDatabase } from '../storage/database';
import { saveEntity } from '../storage/saveEntity';
import { buildTabSetups } from './createBudgetSpreadsheet';
import { FakeSheetsClient } from './FakeSheetsClient';
import { resolveConflict } from './resolveConflict';
import { createSyncEngine } from './syncEngine';

/** Two phones, each with its own copy of the budget, sharing one Google Sheet. */
let client: FakeSheetsClient;
let spreadsheetId: string;
let natePhone: BudgetDatabase;
let wifePhone: BudgetDatabase;
const NATE = 'nate@example.com';
const WIFE = 'wife@example.com';

const sync = (phone: BudgetDatabase) =>
  createSyncEngine({ database: phone, client, spreadsheetId }).sync();
const editCategory = async (
  phone: BudgetDatabase,
  userEmail: string,
  changes: { name?: string; archived?: boolean },
  minute: number,
) => {
  const current = await phone.categories.get('cat1');
  if (!current) throw new Error('category missing on this phone');
  await saveEntity(
    'categories',
    { ...current, ...changes },
    { database: phone, userEmail, now: new Date(`2026-12-04T10:${minute}:00Z`) },
  );
};

describe('savings plans on two phones', () => {
  it('asks before overwriting different edits to the same reserved amount', async () => {
    const initial = {
      id: 'goal_trip_p1',
      goalId: 'trip',
      periodId: 'p1',
      amountCents: 2000,
      date: '2026-12-04',
      note: '',
      isTransferred: false,
    };
    await saveEntity('savingsPlans', initial, { database: natePhone, userEmail: NATE });
    await sync(natePhone);
    await sync(wifePhone);
    await saveEntity(
      'savingsPlans',
      { ...initial, amountCents: 3000 },
      {
        database: natePhone,
        userEmail: NATE,
      },
    );
    await saveEntity(
      'savingsPlans',
      { ...initial, amountCents: 4000 },
      {
        database: wifePhone,
        userEmail: WIFE,
      },
    );
    await sync(natePhone);
    await sync(wifePhone);
    expect(await wifePhone.conflicts.toArray()).toEqual([
      expect.objectContaining({
        entity: 'savingsPlans',
        entityId: initial.id,
        field: 'amountCents',
        ourValue: 4000,
        theirValue: 3000,
      }),
    ]);
  });
});

beforeEach(async () => {
  client = new FakeSheetsClient();
  spreadsheetId = await client.createSpreadsheet('Budget', buildTabSetups());
  natePhone = new BudgetDatabase(`nate-${crypto.randomUUID()}`);
  wifePhone = new BudgetDatabase(`wife-${crypto.randomUUID()}`);
  await saveEntity(
    'categories',
    { id: 'cat1', name: 'Gas' },
    { database: natePhone, userEmail: NATE, now: new Date('2026-12-04T10:00:00Z') },
  );
  await sync(natePhone);
  await sync(wifePhone);
});
afterEach(async () => {
  await natePhone.delete();
  await wifePhone.delete();
});

describe('two phones editing the same item', () => {
  it('keeps both changes when we each changed a different field', async () => {
    await editCategory(natePhone, NATE, { name: 'Fuel' }, 10);
    await editCategory(wifePhone, WIFE, { archived: true }, 11);
    await sync(natePhone);
    await sync(wifePhone);
    await sync(natePhone);

    for (const phone of [natePhone, wifePhone]) {
      expect(await phone.categories.get('cat1')).toMatchObject({ name: 'Fuel', archived: true });
      expect(await phone.conflicts.count()).toBe(0);
    }
  });

  it('asks the second phone to choose when we both changed the same field, then both agree', async () => {
    await editCategory(natePhone, NATE, { name: 'Fuel' }, 10);
    await editCategory(wifePhone, WIFE, { name: 'Gasoline' }, 11);
    await sync(natePhone);
    await sync(wifePhone);

    const [question] = await wifePhone.conflicts.toArray();
    expect(question).toMatchObject({ field: 'name', ourValue: 'Gasoline', theirValue: 'Fuel' });
    expect(await natePhone.conflicts.count()).toBe(0);

    if (!question) throw new Error('expected a question');
    await resolveConflict(question, 'mine', { database: wifePhone, userEmail: WIFE });
    await sync(wifePhone);
    await sync(natePhone);

    for (const phone of [natePhone, wifePhone]) {
      expect(await phone.categories.get('cat1')).toMatchObject({ name: 'Gasoline' });
      expect(await phone.conflicts.count()).toBe(0);
    }
  });

  it('catches up a phone that was offline for several changes', async () => {
    await editCategory(natePhone, NATE, { name: 'Fuel' }, 10);
    await sync(natePhone);
    await editCategory(natePhone, NATE, { archived: true }, 12);
    await sync(natePhone);
    await sync(wifePhone);

    expect(await wifePhone.categories.get('cat1')).toMatchObject({ name: 'Fuel', archived: true });
    expect(await wifePhone.conflicts.count()).toBe(0);
  });
});
