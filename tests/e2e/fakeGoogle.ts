import type { Page } from '@playwright/test';

type Row = unknown[];

/** Pulls the tab title out of a range such as `'Bills'!A5` (with doubled quotes undone). */
function tabOf(range: string): string {
  const match = /^'((?:[^']|'')*)'/.exec(range);
  return (match?.[1] ?? range.split('!')[0] ?? '').replace(/''/g, "'");
}

/** Row number from a range such as `'Bills'!A5`, or 1 when there isn't one. */
function rowOf(range: string): number {
  return Number(/!A(\d+)/.exec(range)?.[1] ?? 1);
}

/**
 * A tiny in-memory Google Sheet that answers the same requests the app makes, so browser
 * tests can check that changes really reach the sheet.
 */
export class FakeSheet {
  readonly tabs = new Map<string, Row[]>();

  /** The rows of one tab, without its header row. */
  rows(tab: string): Row[] {
    return (this.tabs.get(tab) ?? []).slice(1);
  }

  answer(method: string, url: string, body: string | null): unknown {
    const { pathname, searchParams } = new URL(url);
    const path = decodeURIComponent(pathname);
    const json = body ? (JSON.parse(body) as Record<string, unknown>) : {};

    if (method === 'POST' && path.endsWith('/v4/spreadsheets')) {
      const sheets = json.sheets as {
        properties: { title: string };
        data?: { rowData?: { values?: { userEnteredValue?: { stringValue?: string } }[] }[] }[];
      }[];
      sheets.forEach(({ properties, data }) => {
        const headers = data?.[0]?.rowData?.[0]?.values?.map(
          (cell) => cell.userEnteredValue?.stringValue,
        );
        this.tabs.set(properties.title, headers && headers.length > 0 ? [headers] : []);
      });
      return {
        spreadsheetId: 'fake-sheet',
        sheets: sheets.map(({ properties }, sheetId) => ({
          properties: { title: properties.title, sheetId },
        })),
      };
    }
    if (method === 'GET' && searchParams.has('fields')) {
      return {
        sheets: [...this.tabs.keys()].map((title, sheetId) => ({
          properties: {
            title,
            sheetId,
            gridProperties: { rowCount: this.tabs.get(title)?.length ?? 0 },
          },
        })),
      };
    }
    if (path.endsWith('/values:batchGet')) {
      return {
        valueRanges: searchParams
          .getAll('ranges')
          .map((range) => ({ values: this.tabs.get(tabOf(range)) ?? [] })),
      };
    }
    if (path.endsWith('/values:batchUpdate')) {
      for (const write of json.data as { range: string; values: Row[] }[]) {
        const rows = this.rowsFor(tabOf(write.range));
        write.values.forEach((row, offset) => {
          rows[rowOf(write.range) - 1 + offset] = row;
        });
      }
      return {};
    }
    if (path.endsWith(':batchUpdate')) {
      const requests = json.requests as {
        insertDimension?: {
          range: { sheetId: number; startIndex: number; endIndex: number };
        };
        updateCells?: {
          start: { sheetId: number; rowIndex: number; columnIndex: number };
          rows: {
            values: {
              userEnteredValue?: {
                stringValue?: string;
                numberValue?: number;
                boolValue?: boolean;
              };
            }[];
          }[];
        };
      }[];
      const titles = [...this.tabs.keys()];
      for (const request of requests) {
        if (request.insertDimension) {
          const { sheetId, startIndex, endIndex } = request.insertDimension.range;
          this.rowsFor(titles[sheetId] ?? '').splice(
            startIndex,
            0,
            ...Array.from({ length: endIndex - startIndex }, (): Row => []),
          );
        }
        if (request.updateCells) {
          const { start, rows } = request.updateCells;
          const target = this.rowsFor(titles[start.sheetId] ?? '');
          rows.forEach((row, offset) => {
            const cells = (target[start.rowIndex + offset] ??= []);
            row.values.forEach(({ userEnteredValue: value }, column) => {
              cells[start.columnIndex + column] =
                value?.stringValue ?? value?.numberValue ?? value?.boolValue ?? '';
            });
          });
        }
      }
      return {};
    }
    const valuesPath = /\/values\/(.+)$/.exec(path)?.[1];
    if (valuesPath && method === 'GET') {
      return { values: this.rowsFor(tabOf(valuesPath)).map((row) => [...row]) };
    }
    if (valuesPath?.endsWith(':append')) {
      this.rowsFor(tabOf(valuesPath)).push(...(json.values as Row[]));
      return {};
    }
    if (valuesPath?.endsWith(':clear')) {
      this.tabs.set(tabOf(valuesPath), []);
      return {};
    }
    if (valuesPath && method === 'PUT') {
      this.tabs.set(tabOf(valuesPath), [...(json.values as Row[])]);
      return {};
    }
    return {};
  }

  private rowsFor(title: string): Row[] {
    const rows = this.tabs.get(title) ?? [];
    this.tabs.set(title, rows);
    return rows;
  }
}

/**
 * Stands in for Google sign-in and the Sheets API so tests never touch a real account.
 * Pass the same `sheet` to two pages to act like two people sharing one budget.
 */
export async function useFakeGoogle(
  page: Page,
  email = 'nate@example.com',
  sheet = new FakeSheet(),
) {
  await page.route('https://accounts.google.com/gsi/client', (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      body: `window.google = { accounts: { oauth2: {
        initTokenClient: (options) => ({
          requestAccessToken: () => setTimeout(() => options.callback({ access_token: 'fake-token', expires_in: 3600 })),
        }),
        revoke: (token, done) => done(),
      } } };`,
    }),
  );
  await page.route('https://www.googleapis.com/oauth2/v3/userinfo', (route) =>
    route.fulfill({ json: { email } }),
  );
  await page.route('https://sheets.googleapis.com/**', (route) => {
    const request = route.request();
    return route.fulfill({
      json: sheet.answer(request.method(), request.url(), request.postData()),
    });
  });
  return sheet;
}

/** Skips first-run setup by pretending this device is already connected to a budget sheet. */
export async function useConnectedBudget(page: Page, email = 'nate@example.com') {
  await page.addInitScript((userEmail) => {
    localStorage.setItem('budget-buddy.user-email', userEmail);
    localStorage.setItem('budget-buddy.spreadsheet-id', 'fake-sheet');
  }, email);
}

/** After a page load there's no Google token in memory, so sync waits for one Reconnect tap. */
export async function reconnect(page: Page) {
  await page.getByRole('button', { name: 'Reconnect to Google' }).click();
}
