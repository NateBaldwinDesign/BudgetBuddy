export type SheetColumnFormat = 'text' | 'money' | 'date' | 'boolean' | 'number';

export interface TabSetup {
  title: string;
  headers: string[];
  formats: SheetColumnFormat[];
  /** Shows a "please edit in the app" warning when someone edits it by hand. */
  isProtected?: boolean;
}

export interface RowWrite {
  tab: string;
  /** 1-based sheet row number (row 1 is the header). */
  rowNumber: number;
  cells: unknown[];
}

/** Everything the app needs from Google Sheets. Real (Google) and in-memory (Fake) versions exist. */
export interface SheetsClient {
  createSpreadsheet(title: string, tabs: TabSetup[]): Promise<string>;
  /** Adds new tabs (with their header row) to an existing spreadsheet. */
  addTabs(spreadsheetId: string, tabs: TabSetup[]): Promise<void>;
  /** Returns every row (header first) for each requested tab; a missing tab comes back undefined. */
  readTabs(
    spreadsheetId: string,
    titles: string[],
  ): Promise<Record<string, unknown[][] | undefined>>;
  writeRows(spreadsheetId: string, writes: RowWrite[]): Promise<void>;
  appendRows(spreadsheetId: string, tab: string, rows: unknown[][]): Promise<void>;
  /** Clears a tab below the header… or entirely, then writes these rows from the top. */
  replaceTab(spreadsheetId: string, tab: string, rows: unknown[][]): Promise<void>;
}

/** The Google request failed in a way that retrying later may fix (offline, rate limit, server error). */
export class SheetsTemporaryError extends Error {
  override name = 'SheetsTemporaryError';
}

/** We aren't allowed (signed out, or access was removed). The person needs to sign in again. */
export class SheetsAuthError extends Error {
  override name = 'SheetsAuthError';
}
