import { describe, expect, it } from 'vitest';
import { FakeSheetsClient } from './FakeSheetsClient';
import { SUMMARY_TAB_TITLE, buildTabSetups } from './createBudgetSpreadsheet';
import { createSummaryTabRefresher } from './refreshSummaryTab';

async function setup(rows: string[][] | null) {
  const client = new FakeSheetsClient();
  const spreadsheetId = await client.createSpreadsheet('Budget', buildTabSetups());
  let writes = 0;
  const original = client.replaceTab.bind(client);
  client.replaceTab = (...args) => {
    writes += 1;
    return original(...args);
  };
  const state = { rows };
  const refresher = createSummaryTabRefresher({
    client,
    getSpreadsheetId: () => spreadsheetId,
    buildRows: () => state.rows,
  });
  return { client, spreadsheetId, refresher, state, writes: () => writes };
}

describe('createSummaryTabRefresher', () => {
  it('writes the rows with an "updated" line', async () => {
    const { client, spreadsheetId, refresher } = await setup([['Pay period Dec 4 – Dec 17']]);
    await refresher.refresh(new Date('2026-12-05T12:00:00Z'));
    const rows = client.tab(spreadsheetId, SUMMARY_TAB_TITLE);
    expect(rows[0]).toEqual(['Pay period Dec 4 – Dec 17']);
    expect(rows.at(-1)?.[0]).toBe('Last updated');
  });

  it('skips the write when nothing changed, and writes again when it does', async () => {
    const { refresher, state, writes } = await setup([['A']]);
    await refresher.refresh();
    await refresher.refresh();
    expect(writes()).toBe(1);
    state.rows = [['B']];
    await refresher.refresh();
    expect(writes()).toBe(2);
  });

  it('does nothing when there is no current pay period', async () => {
    const { refresher, writes } = await setup(null);
    await refresher.refresh();
    expect(writes()).toBe(0);
  });
});
