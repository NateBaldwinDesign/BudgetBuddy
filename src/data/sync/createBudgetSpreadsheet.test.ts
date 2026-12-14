import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BudgetDatabase } from '../storage/database';
import { FakeSheetsClient } from './FakeSheetsClient';
import {
  DEFAULT_CATEGORY_NAMES,
  DEFAULT_SETTINGS,
  buildTabSetups,
  createBudgetSpreadsheet,
} from './createBudgetSpreadsheet';
import { SHEET_TABS } from './sheetTabs';

let database: BudgetDatabase;
let client: FakeSheetsClient;
const options = () => ({
  client,
  database,
  userEmail: 'nate@example.com',
  now: new Date('2026-12-01T09:00:00Z'),
});

beforeEach(() => {
  database = new BudgetDatabase(`test-${crypto.randomUUID()}`);
  client = new FakeSheetsClient();
});
afterEach(async () => {
  await database.delete();
});

describe('buildTabSetups', () => {
  it('has a readable summary tab first, every data tab, and an About tab', () => {
    const titles = buildTabSetups().map((tab) => tab.title);
    expect(titles[0]).toBe('This Pay Period');
    expect(titles).toEqual(
      expect.arrayContaining(Object.values(SHEET_TABS).map((tab) => tab.title)),
    );
    expect(titles.at(-1)).toBe('About');
  });

  it('protects the summary tab and gives money columns a money format', () => {
    const setups = buildTabSetups();
    expect(setups.find((tab) => tab.title === 'This Pay Period')?.isProtected).toBe(true);
    const bills = setups.find((tab) => tab.title === 'Bills');
    expect(bills?.formats[bills.headers.indexOf('Amount')]).toBe('money');
    expect(bills?.formats[bills.headers.indexOf('Auto Pay?')]).toBe('boolean');
  });
});

describe('createBudgetSpreadsheet', () => {
  it('creates the sheet and saves default categories and settings, ready to sync', async () => {
    const spreadsheetId = await createBudgetSpreadsheet(options());

    expect(client.spreadsheets.has(spreadsheetId)).toBe(true);
    const names = (await database.categories.toArray()).map((category) => category.name);
    expect(names).toEqual(expect.arrayContaining([...DEFAULT_CATEGORY_NAMES]));
    expect(names).not.toContain('Savings');
    expect(await database.settings.get('anchorPayday')).toMatchObject({ value: '2026-12-04' });
    expect(await database.settings.count()).toBe(Object.keys(DEFAULT_SETTINGS).length);
    expect(await database.outbox.count()).toBe(names.length + Object.keys(DEFAULT_SETTINGS).length);
  });

  it('fills the About tab with plain-English help', async () => {
    const spreadsheetId = await createBudgetSpreadsheet(options());
    const about = client.tab(spreadsheetId, 'About').flat().join(' ');
    expect(about).toMatch(/edit in the app/i);
  });
});
