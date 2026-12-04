import type { RowWrite, SheetsClient, TabSetup } from './SheetsClient';

/** An in-memory spreadsheet for tests and browser-test mocks. Behaves like the Google client. */
export class FakeSheetsClient implements SheetsClient {
  readonly spreadsheets = new Map<string, Map<string, unknown[][]>>();
  readonly setups = new Map<string, TabSetup[]>();
  private nextFailure: Error | null = null;
  private spreadsheetCount = 0;

  /** Makes the next call fail with this error (to test retries and offline behavior). */
  failNextCall(error: Error): void {
    this.nextFailure = error;
  }

  tab(spreadsheetId: string, title: string): unknown[][] {
    const tab = this.spreadsheets.get(spreadsheetId)?.get(title);
    if (!tab) throw new Error(`No tab "${title}"`);
    return tab;
  }

  private checkFailure(): void {
    const failure = this.nextFailure;
    this.nextFailure = null;
    if (failure) throw failure;
  }

  createSpreadsheet(title: string, tabs: TabSetup[]): Promise<string> {
    this.checkFailure();
    this.spreadsheetCount += 1;
    const id = `fake-${this.spreadsheetCount}-${title.replace(/\W/g, '')}`;
    this.spreadsheets.set(id, new Map(tabs.map((tab) => [tab.title, [[...tab.headers]]])));
    this.setups.set(id, tabs);
    return Promise.resolve(id);
  }

  addTabs(spreadsheetId: string, tabs: TabSetup[]): Promise<void> {
    this.checkFailure();
    const spreadsheet = this.spreadsheets.get(spreadsheetId);
    if (!spreadsheet) throw new Error(`No spreadsheet "${spreadsheetId}"`);
    for (const tab of tabs) spreadsheet.set(tab.title, [[...tab.headers]]);
    return Promise.resolve();
  }

  readTabs(
    spreadsheetId: string,
    titles: string[],
  ): Promise<Record<string, unknown[][] | undefined>> {
    this.checkFailure();
    const spreadsheet = this.spreadsheets.get(spreadsheetId);
    return Promise.resolve(
      Object.fromEntries(
        titles.map((title) => [title, spreadsheet?.get(title)?.map((row) => [...row])]),
      ),
    );
  }

  writeRows(spreadsheetId: string, writes: RowWrite[]): Promise<void> {
    this.checkFailure();
    for (const write of writes)
      this.tab(spreadsheetId, write.tab)[write.rowNumber - 1] = [...write.cells];
    return Promise.resolve();
  }

  appendRows(spreadsheetId: string, tab: string, rows: unknown[][]): Promise<void> {
    this.checkFailure();
    this.tab(spreadsheetId, tab).push(...rows.map((row) => [...row]));
    return Promise.resolve();
  }

  replaceTab(spreadsheetId: string, tab: string, rows: unknown[][]): Promise<void> {
    this.checkFailure();
    this.spreadsheets.get(spreadsheetId)?.set(
      tab,
      rows.map((row) => [...row]),
    );
    return Promise.resolve();
  }
}
