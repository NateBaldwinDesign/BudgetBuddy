import { rewriteSummaryTab } from './rewriteSummaryTab';
import type { SheetsClient } from './SheetsClient';

export interface SummaryTabRefresherOptions {
  client: SheetsClient;
  getSpreadsheetId: () => string;
  /** null when there's nothing to show (e.g. no pay period covers today). */
  buildRows: () => string[][] | null;
}

/** Keeps the "This Pay Period" tab current, writing only when its content changed. */
export function createSummaryTabRefresher({
  client,
  getSpreadsheetId,
  buildRows,
}: SummaryTabRefresherOptions) {
  let lastWritten = '';

  async function refresh(now = new Date()): Promise<void> {
    const spreadsheetId = getSpreadsheetId();
    const rows = buildRows();
    if (!spreadsheetId || !rows) return;
    const fingerprint = JSON.stringify([spreadsheetId, rows]);
    if (fingerprint === lastWritten) return;
    await rewriteSummaryTab({ client, spreadsheetId, rows, now });
    lastWritten = fingerprint;
  }

  return { refresh };
}
