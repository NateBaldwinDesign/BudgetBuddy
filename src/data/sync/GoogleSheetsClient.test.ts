import { describe, expect, it, vi } from 'vitest';
import { GoogleSheetsClient } from './GoogleSheetsClient';

function setup(responses: unknown[] = [{}]) {
  const request = vi.fn((_url: string, _init?: RequestInit) =>
    Promise.resolve(responses.shift() ?? {}),
  );
  return { request, client: new GoogleSheetsClient(request) };
}
const bodyOf = (init?: RequestInit) => JSON.parse(String(init?.body)) as Record<string, unknown>;

describe('GoogleSheetsClient', () => {
  it('writes rows as plain values (RAW) so typed text is never run as a formula', async () => {
    const { request, client } = setup();
    await client.writeRows('sheet1', [{ tab: "Nate's Bills", rowNumber: 3, cells: ['=1+1', 5] }]);

    const [url, init] = request.mock.calls[0] ?? [];
    expect(url).toContain('/spreadsheets/sheet1/values:batchUpdate');
    expect(bodyOf(init)).toEqual({
      valueInputOption: 'RAW',
      data: [{ range: "'Nate''s Bills'!A3", values: [['=1+1', 5]] }],
    });
  });

  it('reads raw values for each tab and leaves missing tabs undefined', async () => {
    const { request, client } = setup([
      { sheets: [{ properties: { title: 'Bills' } }] },
      { valueRanges: [{ values: [['ID'], ['b1']] }] },
    ]);
    const result = await client.readTabs('sheet1', ['Bills', 'Debts']);

    expect(result).toEqual({ Bills: [['ID'], ['b1']], Debts: undefined });
    const readUrl = String(request.mock.calls[1]?.[0]);
    expect(readUrl).toContain('valueRenderOption=UNFORMATTED_VALUE');
    expect(readUrl).toContain('ranges=%27Bills%27');
    expect(readUrl).not.toContain('Debts');
  });

  it('appends rows below the existing data', async () => {
    const { request, client } = setup();
    await client.appendRows('sheet1', 'Bills', [['b1']]);
    expect(String(request.mock.calls[0]?.[0])).toMatch(
      /values\/'Bills'!A1:append\?valueInputOption=RAW&insertDataOption=INSERT_ROWS/,
    );
  });

  it('creates a spreadsheet with headers, then frozen header rows, formats, and protection', async () => {
    const { request, client } = setup([
      {
        spreadsheetId: 'new1',
        sheets: [
          { properties: { sheetId: 7, title: 'Bills' } },
          { properties: { sheetId: 8, title: 'Summary' } },
        ],
      },
      {},
    ]);
    const id = await client.createSpreadsheet('Budget Buddy', [
      {
        title: 'Bills',
        headers: ['ID', 'Amount', 'Auto Pay?'],
        formats: ['text', 'money', 'boolean'],
      },
      { title: 'Summary', headers: [], formats: [], isProtected: true },
    ]);

    expect(id).toBe('new1');
    const created = bodyOf(request.mock.calls[0]?.[1]);
    expect(JSON.stringify(created)).toContain('"frozenRowCount":1');
    const setup2 = JSON.stringify(bodyOf(request.mock.calls[1]?.[1]));
    expect(setup2).toContain('CURRENCY');
    expect(setup2).toContain('BOOLEAN');
    expect(setup2).toContain('"warningOnly":true');
  });
});
