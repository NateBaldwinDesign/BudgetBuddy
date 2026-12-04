import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BudgetDatabase } from '../storage/database';
import { saveEntity } from '../storage/saveEntity';
import { FakeSheetsClient } from './FakeSheetsClient';
import { SHEET_TABS, cellsToRow, rowToCells } from './sheetTabs';
import { SheetsTemporaryError } from './SheetsClient';
import { createSyncEngine } from './syncEngine';
import { buildTabSetups } from './createBudgetSpreadsheet';

let database: BudgetDatabase;
let client: FakeSheetsClient;
let spreadsheetId: string;
const NATE = { userEmail: 'nate@example.com', now: new Date('2026-12-04T10:00:00Z') };

const engine = (db = database) => createSyncEngine({ database: db, client, spreadsheetId });
const save = (input: { id: string; name: string; archived?: boolean }, db = database) =>
  saveEntity('categories', input, { ...NATE, database: db });
const sheetCategories = () => {
  const [headers, ...rows] = client.tab(spreadsheetId, 'Categories');
  return rows.map((cells) => {
    const result = cellsToRow('categories', headers as string[], cells);
    if (!result.ok) throw new Error(result.message);
    return result.row;
  });
};
/** Simulates the other person (or a hand edit) changing a cell in the sheet. */
const editSheetCell = (id: string, header: string, value: unknown) => {
  const [headers, ...rows] = client.tab(spreadsheetId, 'Categories');
  const row = rows.find((cells) => cells[0] === id);
  if (!row) throw new Error('row not found');
  row[(headers as string[]).indexOf(header)] = value;
};

beforeEach(async () => {
  database = new BudgetDatabase(`test-${crypto.randomUUID()}`);
  client = new FakeSheetsClient();
  spreadsheetId = await client.createSpreadsheet('Budget', buildTabSetups());
});
afterEach(async () => {
  await database.delete();
});

describe('push', () => {
  it('adds a new row to the sheet and empties the outbox', async () => {
    await save({ id: 'cat1', name: 'Gas' });
    await engine().push();

    expect(sheetCategories()).toEqual([expect.objectContaining({ id: 'cat1', name: 'Gas' })]);
    expect(await database.outbox.count()).toBe(0);
  });

  it('updates an existing row in place', async () => {
    const saved = await save({ id: 'cat1', name: 'Gas' });
    await engine().push();
    await save({ ...saved, name: 'Fuel' });
    await engine().push();

    expect(sheetCategories()).toEqual([expect.objectContaining({ id: 'cat1', name: 'Fuel' })]);
  });

  it('merges when the other person changed a different field', async () => {
    const saved = await save({ id: 'cat1', name: 'Gas' });
    await engine().push();
    editSheetCell('cat1', 'Archived', true);
    await save({ ...saved, name: 'Fuel' });
    await engine().push();

    expect(sheetCategories()[0]).toMatchObject({ name: 'Fuel', archived: true });
    expect(await database.categories.get('cat1')).toMatchObject({ name: 'Fuel', archived: true });
    expect(await database.conflicts.count()).toBe(0);
  });

  it('records a conflict (and keeps theirs for now) when both changed the same field', async () => {
    const saved = await save({ id: 'cat1', name: 'Gas' });
    await engine().push();
    editSheetCell('cat1', 'Name', 'Gasoline');
    editSheetCell('cat1', 'Updated By', 'wife@example.com');
    await save({ ...saved, name: 'Fuel' });
    const result = await engine().push();

    expect(result.conflicts).toBe(1);
    expect(sheetCategories()[0]?.name).toBe('Gasoline');
    expect(await database.categories.get('cat1')).toMatchObject({ name: 'Gasoline' });
    expect(await database.conflicts.toArray()).toEqual([
      expect.objectContaining({
        entity: 'categories',
        entityId: 'cat1',
        field: 'name',
        ourValue: 'Fuel',
        theirValue: 'Gasoline',
        theirUpdatedBy: 'wife@example.com',
      }),
    ]);
  });

  it('does not count matching changes as a conflict', async () => {
    const saved = await save({ id: 'cat1', name: 'Gas' });
    await engine().push();
    editSheetCell('cat1', 'Name', 'Fuel');
    await save({ ...saved, name: 'Fuel' });
    await engine().push();

    expect(await database.conflicts.count()).toBe(0);
  });

  it('re-adds a row that was removed from the sheet by hand', async () => {
    const saved = await save({ id: 'cat1', name: 'Gas' });
    await engine().push();
    client.tab(spreadsheetId, 'Categories').splice(1, 1);
    await save({ ...saved, name: 'Fuel' });
    await engine().push();

    expect(sheetCategories()).toEqual([expect.objectContaining({ name: 'Fuel' })]);
  });

  it('does not duplicate rows with predictable IDs created on both phones', async () => {
    const otherPhone = new BudgetDatabase(`test-${crypto.randomUUID()}`);
    await save({ id: 'bill1_2026-12-05', name: 'Same' });
    await save({ id: 'bill1_2026-12-05', name: 'Same' }, otherPhone);
    await engine().push();
    await engine(otherPhone).push();

    expect(sheetCategories()).toHaveLength(1);
    await otherPhone.delete();
  });

  it('keeps the outbox (and survives a reload) when the sheet cannot be reached', async () => {
    await save({ id: 'cat1', name: 'Gas' });
    client.failNextCall(new SheetsTemporaryError('offline'));
    await expect(engine().push()).rejects.toThrow('offline');

    const reopened = new BudgetDatabase(database.name);
    expect(await reopened.outbox.count()).toBe(1);
    reopened.close();
    await engine().push();
    expect(sheetCategories()).toHaveLength(1);
  });

  it('adds columns the app needs at the end of an older sheet’s header row', async () => {
    const [headers] = client.tab(spreadsheetId, 'Money Locations');
    const oldHeaders = (headers as string[]).filter((header) => header !== 'Pay Period');
    client.tab(spreadsheetId, 'Money Locations')[0] = oldHeaders;
    await saveEntity(
      'moneyLocations',
      { id: 'loc1', nickname: 'Cash', balanceCents: 500, periodId: 'pay-2026-11-20' },
      { ...NATE, database },
    );
    await engine().push();

    const [newHeaders, row] = client.tab(spreadsheetId, 'Money Locations');
    expect(newHeaders).toEqual([...oldHeaders, 'Pay Period']);
    const result = cellsToRow('moneyLocations', newHeaders as string[], row ?? []);
    expect(result).toMatchObject({ ok: true, row: { periodId: 'pay-2026-11-20' } });
  });

  it('writes readable helper columns such as the category name', async () => {
    await save({ id: 'cat1', name: 'Gas' });
    await saveEntity(
      'spendingLimits',
      { id: 'lim1', categoryId: 'cat1', amountCents: 20000, periodId: null },
      { ...NATE, database },
    );
    await engine().push();

    const [headers, row] = client.tab(spreadsheetId, 'Spending Limits');
    expect(row?.[(headers as string[]).indexOf('Category')]).toBe('Gas');
  });
});

describe('pull', () => {
  const appendCategory = (id: string, name: string) => {
    const headers = client.tab(spreadsheetId, 'Categories')[0] as string[];
    const row = {
      id,
      name,
      archived: false,
      flexible: false,
      deleted: false,
      updatedAt: '2026-12-05T00:00:00.000Z',
      updatedBy: 'wife@example.com',
    };
    client
      .tab(spreadsheetId, 'Categories')
      .push(rowToCells('categories', row, headers, { categoryNameById: {} }));
  };

  it('brings the other person’s new and changed rows onto this device', async () => {
    appendCategory('cat9', 'Faith');
    await engine().pull();

    expect(await database.categories.get('cat9')).toMatchObject({ name: 'Faith' });
  });

  it('does not overwrite a row with changes still waiting to send', async () => {
    const saved = await save({ id: 'cat1', name: 'Gas' });
    await engine().push();
    await save({ ...saved, name: 'Fuel' });
    editSheetCell('cat1', 'Name', 'Gasoline');
    await engine().pull();

    expect(await database.categories.get('cat1')).toMatchObject({ name: 'Fuel' });
  });

  it('removes device rows that were removed from the sheet', async () => {
    await save({ id: 'cat1', name: 'Gas' });
    await engine().push();
    client.tab(spreadsheetId, 'Categories').splice(1, 1);
    await engine().pull();

    expect(await database.categories.get('cat1')).toBeUndefined();
  });

  it('lists rows it cannot read under "Sheet needs attention" without losing anything', async () => {
    await save({ id: 'cat1', name: 'Gas' });
    await engine().push();
    editSheetCell('cat1', 'Name', '');
    client.tab(spreadsheetId, 'Categories').push(['', 'Typed by hand']);
    const result = await engine().pull();

    expect(result.needsAttention).toEqual([
      expect.objectContaining({
        tab: 'Categories',
        rowNumber: 2,
        message: expect.stringContaining('Name'),
      }),
      expect.objectContaining({
        tab: 'Categories',
        rowNumber: 3,
        message: expect.stringContaining('ID'),
      }),
    ]);
    expect(await database.categories.get('cat1')).toMatchObject({ name: 'Gas' });
  });

  it('reads columns by header even when they were reordered by hand', async () => {
    appendCategory('cat9', 'Faith');
    const tab = client.tab(spreadsheetId, 'Categories');
    for (const row of tab) row.reverse();
    await engine().pull();

    expect(await database.categories.get('cat9')).toMatchObject({ name: 'Faith' });
  });
});

describe('sync', () => {
  it('pushes then pulls', async () => {
    await save({ id: 'cat1', name: 'Gas' });
    const headers = client.tab(spreadsheetId, SHEET_TABS.categories.title)[0] as string[];
    client.tab(spreadsheetId, 'Categories').push(
      rowToCells(
        'categories',
        {
          id: 'cat2',
          name: 'Faith',
          archived: false,
          flexible: false,
          deleted: false,
          updatedAt: '2026-12-05T00:00:00.000Z',
          updatedBy: 'w',
        },
        headers,
        { categoryNameById: {} },
      ),
    );
    await engine().sync();

    expect(await database.categories.count()).toBe(2);
    expect(sheetCategories()).toHaveLength(2);
  });
});
