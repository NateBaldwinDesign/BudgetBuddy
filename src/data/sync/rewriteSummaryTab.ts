import { SUMMARY_TAB_TITLE } from './createBudgetSpreadsheet';
import type { SheetsClient } from './SheetsClient';

/** Rewrites the read-only "This Pay Period" tab with the given rows, a note, and when it was updated. */
export async function rewriteSummaryTab(options: {
  client: SheetsClient;
  spreadsheetId: string;
  rows: readonly (readonly string[])[];
  now?: Date;
}): Promise<void> {
  const { client, spreadsheetId, rows, now = new Date() } = options;
  await client.replaceTab(spreadsheetId, SUMMARY_TAB_TITLE, [
    ...rows.map((row) => [...row]),
    [],
    ['This tab is filled in by Budget Buddy. Changes made here will be replaced.'],
    ['Last updated', now.toLocaleString('en-US')],
  ]);
}
