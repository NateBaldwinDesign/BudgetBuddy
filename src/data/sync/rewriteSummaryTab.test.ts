import { describe, expect, it } from 'vitest';
import { FakeSheetsClient } from './FakeSheetsClient';
import { SUMMARY_TAB_TITLE, buildTabSetups } from './createBudgetSpreadsheet';
import { rewriteSummaryTab } from './rewriteSummaryTab';

describe('rewriteSummaryTab', () => {
  it('replaces the summary tab with the heading and each line', async () => {
    const client = new FakeSheetsClient();
    const id = await client.createSpreadsheet('Budget', buildTabSetups());
    await rewriteSummaryTab({
      client,
      spreadsheetId: id,
      heading: 'Pay period Dec 4 – Dec 17, 2026',
      lines: [
        { label: 'Money in', value: '$3,200.00' },
        { label: 'Left to spend', value: '$410.00' },
      ],
      now: new Date('2026-12-05T12:00:00Z'),
    });
    const rows = client.tab(id, SUMMARY_TAB_TITLE);
    expect(rows[0]).toEqual(['Pay period Dec 4 – Dec 17, 2026']);
    expect(rows).toContainEqual(['Money in', '$3,200.00']);
    expect(rows).toContainEqual(['Left to spend', '$410.00']);
    expect(rows.at(-1)?.[0]).toBe('Last updated');
  });
});
