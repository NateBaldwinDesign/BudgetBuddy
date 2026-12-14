import type { GoogleRequest } from './googleRequest';
import type { RowWrite, SheetsClient, TabSetup } from './SheetsClient';

const SHEETS_API = 'https://sheets.googleapis.com/v4/spreadsheets';

/** 'Tab name' quoted for A1 ranges (single quotes inside a name are doubled). */
export const quoteTab = (title: string) => `'${title.replace(/'/g, "''")}'`;

interface CreatedSpreadsheet {
  spreadsheetId: string;
  sheets?: {
    properties: { sheetId: number; title: string; gridProperties?: { rowCount: number } };
  }[];
}

/** Talks to Google Sheets. Writes keep text literal, never interpreting it as a formula. */
export class GoogleSheetsClient implements SheetsClient {
  private readonly request: GoogleRequest;

  constructor(request: GoogleRequest) {
    this.request = request;
  }

  async createSpreadsheet(title: string, tabs: TabSetup[]): Promise<string> {
    const created = (await this.request(SHEETS_API, {
      method: 'POST',
      body: JSON.stringify({
        properties: { title },
        sheets: tabs.map((tab) => ({
          properties: {
            title: tab.title,
            gridProperties: { frozenRowCount: tab.headers.length > 0 ? 1 : 0 },
          },
          data: [
            {
              rowData: [
                {
                  values: tab.headers.map((header) => ({
                    userEnteredValue: { stringValue: header },
                    userEnteredFormat: { textFormat: { bold: true } },
                  })),
                },
              ],
            },
          ],
        })),
      }),
    })) as CreatedSpreadsheet;

    const sheetIdByTitle = new Map(
      created.sheets?.map((sheet) => [sheet.properties.title, sheet.properties.sheetId]),
    );
    const requests = tabs.flatMap((tab) => {
      const sheetId = sheetIdByTitle.get(tab.title);
      if (sheetId === undefined) return [];
      const columnRange = (index: number) => ({
        sheetId,
        startRowIndex: 1,
        startColumnIndex: index,
        endColumnIndex: index + 1,
      });
      const formatRequests = tab.formats.flatMap((format, index): Record<string, unknown>[] => {
        if (format === 'money') {
          return [
            {
              repeatCell: {
                range: columnRange(index),
                cell: {
                  userEnteredFormat: { numberFormat: { type: 'CURRENCY', pattern: '"$"#,##0.00' } },
                },
                fields: 'userEnteredFormat.numberFormat',
              },
            },
          ];
        }
        if (format === 'boolean') {
          return [
            {
              setDataValidation: {
                range: columnRange(index),
                rule: { condition: { type: 'BOOLEAN' } },
              },
            },
          ];
        }
        return [];
      });
      const protection = tab.isProtected
        ? [{ addProtectedRange: { protectedRange: { range: { sheetId }, warningOnly: true } } }]
        : [];
      return [...formatRequests, ...protection];
    });
    if (requests.length > 0) {
      await this.request(`${SHEETS_API}/${created.spreadsheetId}:batchUpdate`, {
        method: 'POST',
        body: JSON.stringify({ requests }),
      });
    }
    return created.spreadsheetId;
  }

  async addTabs(spreadsheetId: string, tabs: TabSetup[]): Promise<void> {
    if (tabs.length === 0) return;
    await this.request(`${SHEETS_API}/${spreadsheetId}:batchUpdate`, {
      method: 'POST',
      body: JSON.stringify({
        requests: tabs.map((tab) => ({
          addSheet: {
            properties: { title: tab.title, gridProperties: { frozenRowCount: 1 } },
          },
        })),
      }),
    });
    await this.writeRows(
      spreadsheetId,
      tabs.map((tab) => ({ tab: tab.title, rowNumber: 1, cells: tab.headers })),
    );
  }

  async readTabs(
    spreadsheetId: string,
    titles: string[],
  ): Promise<Record<string, unknown[][] | undefined>> {
    const metadata = (await this.request(
      `${SHEETS_API}/${spreadsheetId}?fields=sheets.properties.title`,
    )) as { sheets?: { properties: { title: string } }[] };
    const existing = new Set(metadata.sheets?.map((sheet) => sheet.properties.title));
    const present = titles.filter((title) => existing.has(title));
    const result: Record<string, unknown[][] | undefined> = Object.fromEntries(
      titles.map((title) => [title, undefined]),
    );
    if (present.length === 0) return result;

    const params = new URLSearchParams({
      valueRenderOption: 'UNFORMATTED_VALUE',
      dateTimeRenderOption: 'FORMATTED_STRING',
      majorDimension: 'ROWS',
    });
    for (const title of present) params.append('ranges', quoteTab(title));
    const response = (await this.request(
      `${SHEETS_API}/${spreadsheetId}/values:batchGet?${params.toString()}`,
    )) as {
      valueRanges?: { values?: unknown[][] }[];
    };
    present.forEach((title, index) => {
      result[title] = response.valueRanges?.[index]?.values ?? [];
    });
    return result;
  }

  async writeRows(spreadsheetId: string, writes: RowWrite[]): Promise<void> {
    await this.request(`${SHEETS_API}/${spreadsheetId}/values:batchUpdate`, {
      method: 'POST',
      body: JSON.stringify({
        valueInputOption: 'RAW',
        data: writes.map((write) => ({
          range: `${quoteTab(write.tab)}!A${write.rowNumber}`,
          values: [write.cells],
        })),
      }),
    });
  }

  async appendRows(spreadsheetId: string, tab: string, rows: unknown[][]): Promise<void> {
    if (rows.length === 0) return;
    const [metadata, data] = (await Promise.all([
      this.request(
        `${SHEETS_API}/${spreadsheetId}?fields=sheets.properties(sheetId,title,gridProperties.rowCount)`,
      ),
      this.request(
        `${SHEETS_API}/${spreadsheetId}/values/${quoteTab(tab)}?valueRenderOption=UNFORMATTED_VALUE`,
      ),
    ])) as [CreatedSpreadsheet, { values?: unknown[][] }];
    const sheet = metadata.sheets?.find((sheet) => sheet.properties.title === tab)?.properties;
    if (!sheet) throw new Error(`The "${tab}" tab is missing from the spreadsheet.`);

    // Unchecked boxes fill otherwise empty rows with FALSE; Google's table detection counts them.
    const lastDataRowIndex = (data.values ?? []).findLastIndex((row) =>
      row.some((value) => value !== '' && value !== null && value !== undefined && value !== false),
    );
    const startRowIndex = Math.max(1, lastDataRowIndex + 1);
    const cellRows = rows.map((row) => ({
      values: row.map((value) => {
        if (value === null || value === undefined) return {};
        if (typeof value === 'string') return { userEnteredValue: { stringValue: value } };
        if (typeof value === 'number' && Number.isFinite(value))
          return { userEnteredValue: { numberValue: value } };
        if (typeof value === 'boolean') return { userEnteredValue: { boolValue: value } };
        throw new Error(`The "${tab}" tab has a value that cannot be saved to Google Sheets.`);
      }),
    }));

    // Insert and write atomically, so concurrent additions shift down instead of being overwritten.
    await this.request(`${SHEETS_API}/${spreadsheetId}:batchUpdate`, {
      method: 'POST',
      body: JSON.stringify({
        requests: [
          {
            insertDimension: {
              range: {
                sheetId: sheet.sheetId,
                dimension: 'ROWS',
                startIndex: startRowIndex,
                endIndex: startRowIndex + rows.length,
              },
              inheritFromBefore: startRowIndex > 1 || sheet.gridProperties?.rowCount === 1,
            },
          },
          {
            updateCells: {
              start: { sheetId: sheet.sheetId, rowIndex: startRowIndex, columnIndex: 0 },
              rows: cellRows,
              fields: 'userEnteredValue',
            },
          },
        ],
      }),
    });
  }

  async replaceTab(spreadsheetId: string, tab: string, rows: unknown[][]): Promise<void> {
    await this.request(`${SHEETS_API}/${spreadsheetId}/values/${quoteTab(tab)}:clear`, {
      method: 'POST',
    });
    await this.request(
      `${SHEETS_API}/${spreadsheetId}/values/${quoteTab(tab)}!A1?valueInputOption=RAW`,
      {
        method: 'PUT',
        body: JSON.stringify({ values: rows }),
      },
    );
  }
}
