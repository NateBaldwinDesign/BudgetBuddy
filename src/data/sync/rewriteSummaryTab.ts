import { SUMMARY_TAB_TITLE } from './createBudgetSpreadsheet';
import type { SheetsClient } from './SheetsClient';

export interface SummaryLine {
  label: string;
  value: string | number;
}

/** Rewrites the read-only "This Pay Period" tab with a heading, plain label/value lines, and when it was updated. */
export async function rewriteSummaryTab(options: {
  client: SheetsClient;
  spreadsheetId: string;
  heading: string;
  lines: SummaryLine[];
  now?: Date;
}): Promise<void> {
  const { client, spreadsheetId, heading, lines, now = new Date() } = options;
  const rows: unknown[][] = [
    [heading],
    ['This tab is filled in by Budget Buddy. Changes made here will be replaced.'],
    [],
    ...lines.map((line) => [line.label, line.value]),
    [],
    ['Last updated', now.toLocaleString('en-US')],
  ];
  await client.replaceTab(spreadsheetId, SUMMARY_TAB_TITLE, rows);
}
