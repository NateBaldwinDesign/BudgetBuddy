import { describe, expect, it, vi } from 'vitest';
import { FakeSheet } from '../../../tests/e2e/fakeGoogle';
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

  it.each([
    {
      name: 'a thousand rows of unchecked checkboxes',
      values: [['ID', 'Name', 'Auto Pay?'], ...Array.from({ length: 999 }, () => ['', '', false])],
      startRowIndex: 1,
    },
    {
      name: 'existing records followed by unchecked checkboxes',
      values: [['ID'], ['b1'], ['', '', false], ['', '', false]],
      startRowIndex: 2,
    },
    {
      name: 'existing records below an old blank gap',
      values: [['ID'], ['', '', false], [], ['b1'], ['', '', false]],
      startRowIndex: 4,
    },
    {
      name: 'a hand-entered row that has no ID',
      values: [['ID'], ['b1'], ['', 'Keep this note'], ['', '', false]],
      startRowIndex: 3,
    },
    {
      name: 'a row containing zero',
      values: [['ID'], ['', 0], ['', '', false]],
      startRowIndex: 2,
    },
  ])('places new records correctly with $name', async ({ values, startRowIndex }) => {
    const { request, client } = setup([
      { sheets: [{ properties: { sheetId: 7, title: "Nate's Bills" } }] },
      { values },
      {},
    ]);

    await client.appendRows('sheet1', "Nate's Bills", [
      ['b2', '=1+1', 25.5, false, null],
      ['b3', 'Another bill', 0, true, ''],
    ]);

    expect(String(request.mock.calls[1]?.[0])).toContain(
      "/values/'Nate''s Bills'?valueRenderOption=UNFORMATTED_VALUE",
    );
    expect(request.mock.calls[2]?.[0]).toBe(
      'https://sheets.googleapis.com/v4/spreadsheets/sheet1:batchUpdate',
    );
    // Inserting and writing together keeps another device's newly added rows from being overwritten.
    expect(bodyOf(request.mock.calls[2]?.[1])).toEqual({
      requests: [
        {
          insertDimension: {
            range: {
              sheetId: 7,
              dimension: 'ROWS',
              startIndex: startRowIndex,
              endIndex: startRowIndex + 2,
            },
            inheritFromBefore: startRowIndex > 1,
          },
        },
        {
          updateCells: {
            start: { sheetId: 7, rowIndex: startRowIndex, columnIndex: 0 },
            rows: [
              {
                values: [
                  { userEnteredValue: { stringValue: 'b2' } },
                  { userEnteredValue: { stringValue: '=1+1' } },
                  { userEnteredValue: { numberValue: 25.5 } },
                  { userEnteredValue: { boolValue: false } },
                  {},
                ],
              },
              {
                values: [
                  { userEnteredValue: { stringValue: 'b3' } },
                  { userEnteredValue: { stringValue: 'Another bill' } },
                  { userEnteredValue: { numberValue: 0 } },
                  { userEnteredValue: { boolValue: true } },
                  { userEnteredValue: { stringValue: '' } },
                ],
              },
            ],
            fields: 'userEnteredValue',
          },
        },
      ],
    });
  });

  it('does not request or insert anything when there are no rows to append', async () => {
    const { request, client } = setup();
    await client.appendRows('sheet1', 'Bills', []);
    expect(request).not.toHaveBeenCalled();
  });

  it('reports a missing tab without writing any rows', async () => {
    const { request, client } = setup([{ sheets: [] }, {}]);
    await expect(client.appendRows('sheet1', 'Bills', [['b1']])).rejects.toThrow(
      'The "Bills" tab is missing from the spreadsheet.',
    );
    expect(request).toHaveBeenCalledTimes(2);
  });

  it('does not report success when inserting the rows fails', async () => {
    const failure = new Error('Google could not save the rows.');
    const request = vi
      .fn()
      .mockResolvedValueOnce({ sheets: [{ properties: { sheetId: 7, title: 'Bills' } }] })
      .mockResolvedValueOnce({ values: [['ID']] })
      .mockRejectedValueOnce(failure);
    const client = new GoogleSheetsClient(request);
    await expect(client.appendRows('sheet1', 'Bills', [['b1']])).rejects.toBe(failure);
  });

  it('can append when the header is the only row left in the grid', async () => {
    const { request, client } = setup([
      {
        sheets: [{ properties: { sheetId: 7, title: 'Bills', gridProperties: { rowCount: 1 } } }],
      },
      { values: [['ID']] },
      {},
    ]);
    await client.appendRows('sheet1', 'Bills', [['b1']]);
    expect(JSON.stringify(bodyOf(request.mock.calls[2]?.[1]))).toContain(
      '"inheritFromBefore":true',
    );
  });

  it("writes at row 2 above checkbox placeholders without losing either device's additions", async () => {
    const sheet = new FakeSheet();
    sheet.tabs.set('Bills', [
      ['ID', 'Name', 'Auto Pay?'],
      ...Array.from({ length: 999 }, () => ['', '', false]),
    ]);
    const request = (url: string, init?: RequestInit) =>
      Promise.resolve(
        sheet.answer(init?.method ?? 'GET', url, typeof init?.body === 'string' ? init.body : null),
      );
    const firstDevice = new GoogleSheetsClient(request);
    const secondDevice = new GoogleSheetsClient(request);

    await Promise.all([
      firstDevice.appendRows('sheet1', 'Bills', [['b1', '=1+1', true]]),
      secondDevice.appendRows('sheet1', 'Bills', [['b2', 'Another bill', false]]),
    ]);

    const rows = sheet.rows('Bills');
    expect(rows.slice(0, 2)).toEqual(
      expect.arrayContaining([
        ['b1', '=1+1', true],
        ['b2', 'Another bill', false],
      ]),
    );
    expect(rows.slice(2)).toEqual(Array.from({ length: 999 }, () => ['', '', false]));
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
