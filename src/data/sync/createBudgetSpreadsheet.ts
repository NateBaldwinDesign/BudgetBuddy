import { createId } from '../../functions/createId';
import { SCHEMA_VERSION } from '../schemas';
import type { BudgetDatabase } from '../storage/database';
import { saveEntity } from '../storage/saveEntity';
import type { SheetColumnFormat, SheetsClient, TabSetup } from './SheetsClient';
import { SHEET_TABS, type SheetColumn, type TabDefinition } from './sheetTabs';

export const SUMMARY_TAB_TITLE = 'This Pay Period';
export const ABOUT_TAB_TITLE = 'About';

/** Starting categories for a new spreadsheet. Categories are for bills only. */
export const DEFAULT_CATEGORY_NAMES = [
  'Faith',
  'Entertainment',
  'Education',
  'Life insurance',
  'Home warranty',
  'Business',
  'Internet',
  'Storage',
  'Auto insurance',
  'Car payment',
  'Cellphones',
  'Trash',
  'Health',
  'Family',
  'Tradition',
  'Misc',
] as const;

export const DEFAULT_SETTINGS = {
  anchorPayday: '2026-12-04',
  payPeriodDays: '14',
  balancingWindow: '2',
  warningInfoPercent: '75',
  warningCautionPercent: '90',
  warningDangerPercent: '98',
  schemaVersion: String(SCHEMA_VERSION),
} satisfies Record<string, string>;

const ABOUT_ROWS = [
  ['Budget Buddy'],
  [
    'This spreadsheet is where Budget Buddy keeps your budget. Please edit in the app when possible.',
  ],
  ['"This Pay Period" is rewritten by the app. Changes there are not saved.'],
  ['Other tabs can be edited by hand. Keep the ID column and the header row as they are.'],
  ['If a row cannot be read, the app lists it under "Sheet needs attention" in More.'],
  [`Data version: ${SCHEMA_VERSION}`],
];

function formatFor(column: SheetColumn): SheetColumnFormat {
  if (column.computed) return 'text';
  if (
    column.type === 'money' ||
    column.type === 'date' ||
    column.type === 'boolean' ||
    column.type === 'number'
  ) {
    return column.type;
  }
  return 'text';
}

/** Headers and formats for one data tab (old, legacy-only columns are left out). */
export function buildTabSetup(tab: TabDefinition): TabSetup {
  const columns = tab.columns.filter((column) => !column.legacy);
  return {
    title: tab.title,
    headers: columns.map((column) => column.header),
    formats: columns.map(formatFor),
  };
}

/** Every tab the app creates, in the order they appear in the spreadsheet. */
export function buildTabSetups(): TabSetup[] {
  const dataTabs = Object.values(SHEET_TABS).map(buildTabSetup);
  return [
    { title: SUMMARY_TAB_TITLE, headers: [], formats: [], isProtected: true },
    ...dataTabs,
    { title: ABOUT_TAB_TITLE, headers: [], formats: [], isProtected: true },
  ];
}

export interface CreateSpreadsheetOptions {
  client: SheetsClient;
  database: BudgetDatabase;
  userEmail: string;
  title?: string;
  now?: Date;
}

/** Creates a fresh budget spreadsheet and queues the default categories and settings to fill it. */
export async function createBudgetSpreadsheet({
  client,
  database,
  userEmail,
  title = 'Budget Buddy',
  now = new Date(),
}: CreateSpreadsheetOptions): Promise<string> {
  const spreadsheetId = await client.createSpreadsheet(title, buildTabSetups());
  await client.replaceTab(spreadsheetId, ABOUT_TAB_TITLE, ABOUT_ROWS);
  const saveOptions = { database, userEmail, now };
  for (const name of DEFAULT_CATEGORY_NAMES) {
    await saveEntity('categories', { id: createId(), name }, saveOptions);
  }
  for (const [id, value] of Object.entries(DEFAULT_SETTINGS)) {
    await saveEntity('settings', { id, value }, saveOptions);
  }
  return spreadsheetId;
}
