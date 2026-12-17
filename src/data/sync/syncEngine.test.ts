import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BudgetDatabase } from '../storage/database';
import { saveEntity } from '../storage/saveEntity';
import { FakeSheetsClient } from './FakeSheetsClient';
import { SHEET_TABS, cellsToRow, rowToCells } from './sheetTabs';
import { SheetsTemporaryError } from './SheetsClient';
import { createSyncEngine } from './syncEngine';
import { buildTabSetups } from './createBudgetSpreadsheet';
import { SCHEMA_VERSION } from '../schemas';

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
  it('upgrades legacy sources only after complete validated pulls and keeps other money a scalar', async () => {
    client.tab(spreadsheetId, 'Settings').push(['schemaVersion', '15']);
    await client.replaceTab(spreadsheetId, 'Allowances', [
      ['ID', 'Name', 'Type', 'Other Money'],
      ['mini', 'Christmas', 'Mini budget', 30],
    ]);
    await client.replaceTab(spreadsheetId, 'Mini Budget Lines', [
      ['ID', 'Allowance ID', 'Group ID', 'Name', 'Planned'],
      ['line', 'mini', 'group', 'Gifts', 50],
    ]);
    await client.replaceTab(spreadsheetId, 'Mini Budget Funding', [
      ['ID', 'Allowance ID', 'From', 'Savings Goal ID', 'Amount'],
      ['fund', 'mini', 'Savings', 'goal', 20],
    ]);
    await client.replaceTab(spreadsheetId, 'Savings Activity', [
      ['ID', 'Goal ID', 'Date', 'Amount'],
      ['fund', 'goal', '2026-12-01', -20],
    ]);
    await engine().sync();
    expect(await database.allowances.get('mini')).toMatchObject({
      spendingTargetCents: 5000,
      otherMoneyCents: 3000,
      otherMoneyAvailableDate: null,
    });
    expect(await database.miniBudgetFunding.count()).toBe(1);
    expect(await database.miniBudgetFunding.get('fund')).toMatchObject({
      amountCents: 2000,
      availableDate: '2026-12-01',
      migrationState: 'ready',
    });
    expect(await database.savingsActivity.get('fund')).toMatchObject({ amountCents: -2000 });
    expect(await database.settings.get('schemaVersion')).toMatchObject({
      value: String(SCHEMA_VERSION),
    });
    expect(await database.outbox.count()).toBe(0);
  });
  it('refuses newer sheet data before changing headers, tabs, rows, or the outbox', async () => {
    client.tab(spreadsheetId, 'Settings').push(['schemaVersion', '999']);
    await save({ id: 'cat1', name: 'Gas' });
    await expect(engine().push()).rejects.toThrow(/newer version/);
    expect(sheetCategories()).toEqual([]);
    expect(await database.outbox.count()).toBe(1);
  });

  it('does not overwrite an invalid remote ledger row with a queued local version', async () => {
    const saved = await saveEntity(
      'miniBudgetReleases',
      {
        id: 'release',
        allowanceId: 'mini',
        date: '2026-12-01',
        amountCents: 100,
        destination: 'paycheck',
        periodId: 'p',
        sources: [{ fundingId: 'fund', cents: 100 }],
      },
      { ...NATE, database },
    );
    await engine().push();
    const tab = client.tab(spreadsheetId, 'Mini Budget Releases');
    const headers = tab[0] as string[];
    const remoteRow = tab[1];
    if (!remoteRow) throw new Error('release row not found');
    remoteRow[headers.indexOf('Sources')] = 'not-json';
    await saveEntity(
      'miniBudgetReleases',
      { ...saved, amountCents: 200, sources: [{ fundingId: 'fund', cents: 200 }] },
      { ...NATE, database },
    );
    await expect(engine().push()).rejects.toThrow(/cannot be read/i);
    expect(remoteRow[headers.indexOf('Sources')]).toBe('not-json');
    expect(await database.outbox.count()).toBe(1);
  });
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

  it('writes readable helper columns such as the allowance and category names', async () => {
    await save({ id: 'cat1', name: 'Car' });
    await saveEntity(
      'allowances',
      { id: 'gas', name: 'Gas', categoryId: 'cat1' },
      { ...NATE, database },
    );
    await saveEntity(
      'spendingLimits',
      { id: 'lim1', allowanceId: 'gas', amountCents: 20000, periodId: null },
      { ...NATE, database },
    );
    await engine().push();

    const [headers, row] = client.tab(spreadsheetId, 'Spending Limits');
    expect(row?.[(headers as string[]).indexOf('Allowance')]).toBe('Gas');
    expect(row?.[(headers as string[]).indexOf('Category')]).toBe('Car');
  });
});

describe('pull', () => {
  const appendCategory = (id: string, name: string) => {
    const headers = client.tab(spreadsheetId, 'Categories')[0] as string[];
    const row = {
      id,
      name,
      archived: false,
      deleted: false,
      updatedAt: '2026-12-05T00:00:00.000Z',
      updatedBy: 'wife@example.com',
    };
    client
      .tab(spreadsheetId, 'Categories')
      .push(rowToCells('categories', row, headers, { categoryNameById: {}, allowanceById: {} }));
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

  it('skips empty rows that only have unticked checkboxes', async () => {
    await save({ id: 'cat1', name: 'Gas' });
    await engine().push();
    const tab = client.tab(spreadsheetId, 'Categories');
    const blankWithCheckboxes = (tab[0] ?? []).map((header) =>
      header === 'Archived' || header === 'Deleted' ? false : '',
    );
    tab.push(blankWithCheckboxes, [...blankWithCheckboxes]);
    const { needsAttention } = await engine().pull();

    expect(needsAttention).toEqual([]);
  });

  it('reads columns by header even when they were reordered by hand', async () => {
    appendCategory('cat9', 'Faith');
    const tab = client.tab(spreadsheetId, 'Categories');
    for (const row of tab) row.reverse();
    await engine().pull();

    expect(await database.categories.get('cat9')).toMatchObject({ name: 'Faith' });
  });
});

describe('the Settings tab (its ID column is called "Key")', () => {
  it('updates the same row when a setting changes, and reads it back', async () => {
    const setting = await saveEntity(
      'settings',
      { id: 'payday', value: 'Friday' },
      { ...NATE, database },
    );
    await engine().push();
    await saveEntity('settings', { ...setting, value: 'Monday' }, { ...NATE, database });
    await engine().push();

    expect(client.tab(spreadsheetId, 'Settings')).toHaveLength(2);
    await database.settings.clear();
    const { needsAttention } = await engine().pull();
    expect(needsAttention).toEqual([]);
    expect(await database.settings.get('payday')).toMatchObject({ value: 'Monday' });
  });
});

describe('a sheet made before allowances', () => {
  const removeAllowancesTab = () => client.spreadsheets.get(spreadsheetId)?.delete('Allowances');

  it('gets an Allowances tab when pushing an allowance', async () => {
    removeAllowancesTab();
    await saveEntity('allowances', { id: 'gas', name: 'Gas' }, { ...NATE, database });
    await engine().push();

    const [headers, row] = client.tab(spreadsheetId, 'Allowances');
    expect(headers).toEqual(SHEET_TABS.allowances.columns.map((column) => column.header));
    expect(row?.[0]).toBe('gas');
  });

  it('gets an Allowances tab when pulling, instead of listing it as missing', async () => {
    removeAllowancesTab();
    const { needsAttention } = await engine().pull();

    expect(needsAttention).toEqual([]);
    expect(client.tab(spreadsheetId, 'Allowances')).toHaveLength(1);
  });

  it('turns categories used for spending into allowances, once, and sends them to the sheet', async () => {
    removeAllowancesTab();
    const categories = client.tab(spreadsheetId, 'Categories');
    categories[0] = [...(categories[0] as string[]), 'Flexible'];
    const headers = categories[0] as string[];
    const meta = ['2026-11-01T00:00:00.000Z', 'wife@example.com', false];
    const categoryRow = (id: string, name: string, flexible: boolean) =>
      headers.map(
        (header) =>
          ({ ID: id, Name: name, Archived: false, Flexible: flexible })[header] ??
          meta[['Updated', 'Updated By', 'Deleted'].indexOf(header)] ??
          '',
      );
    categories.push(
      categoryRow('groceries', 'Groceries', false),
      categoryRow('fun', 'Fun money', true),
      categoryRow('internet', 'Internet', false),
    );
    const purchases = client.tab(spreadsheetId, 'Purchases');
    purchases[0] = [...(purchases[0] as string[]), 'Category ID'];
    const purchaseHeaders = purchases[0] as string[];
    purchases.push(
      purchaseHeaders.map(
        (header) =>
          ({
            ID: 'p1',
            Date: '2026-11-02',
            Amount: 40,
            'Pay Period': 'pp1',
            'Category ID': 'groceries',
            Updated: meta[0],
            Deleted: false,
          })[header] ?? '',
      ),
    );

    await engine().sync();
    expect(
      (await database.allowances.toArray()).map(({ id, name, categoryId, flexible }) => ({
        id,
        name,
        categoryId,
        flexible,
      })),
    ).toEqual([
      { id: 'fun', name: 'Fun money', categoryId: 'fun', flexible: true },
      { id: 'groceries', name: 'Groceries', categoryId: 'groceries', flexible: false },
    ]);
    expect(await database.purchases.get('p1')).toMatchObject({ allowanceId: 'groceries' });
    expect(client.tab(spreadsheetId, 'Allowances')).toHaveLength(3);
    expect(await database.outbox.count()).toBe(0);

    await database.allowances.clear();
    await saveEntity('allowances', { id: 'gas', name: 'Gas' }, { ...NATE, database });
    await engine().sync();
    expect(await database.allowances.count()).toBe(3);
  });

  it('still reports other missing tabs instead of re-creating them', async () => {
    client.spreadsheets.get(spreadsheetId)?.delete('Bills');
    const { needsAttention } = await engine().pull();

    expect(needsAttention).toEqual([expect.objectContaining({ tab: 'Bills' })]);
    expect(() => client.tab(spreadsheetId, 'Bills')).toThrow();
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
          deleted: false,
          updatedAt: '2026-12-05T00:00:00.000Z',
          updatedBy: 'w',
        },
        headers,
        { categoryNameById: {}, allowanceById: {} },
      ),
    );
    await engine().sync();

    expect(await database.categories.count()).toBe(2);
    expect(sheetCategories()).toHaveLength(2);
  });
});
