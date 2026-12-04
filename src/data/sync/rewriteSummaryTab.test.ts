import { describe, expect, it } from 'vitest';
import { FakeSheetsClient } from './FakeSheetsClient';
import { SUMMARY_TAB_TITLE, buildTabSetups } from './createBudgetSpreadsheet';
import { rewriteSummaryTab } from './rewriteSummaryTab';

describe('rewriteSummaryTab', () => {
  it('replaces the summary tab with the rows, a note, and when it was updated', async () => {
    const client = new FakeSheetsClient();
    const id = await client.createSpreadsheet('Budget', buildTabSetups());
    await rewriteSummaryTab({
      client,
      spreadsheetId: id,
      rows: [['Pay period Dec 4 – Dec 17'], ['Money in', '$3,200.00']],
      now: new Date('2026-12-05T12:00:00Z'),
    });
    const rows = client.tab(id, SUMMARY_TAB_TITLE);
    expect(rows[0]).toEqual(['Pay period Dec 4 – Dec 17']);
    expect(rows).toContainEqual(['Money in', '$3,200.00']);
    expect(rows.at(-2)?.[0]).toMatch(/filled in by Budget Buddy/);
    expect(rows.at(-1)?.[0]).toBe('Last updated');
  });
});
