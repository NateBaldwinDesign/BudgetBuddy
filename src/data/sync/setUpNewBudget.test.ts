import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BudgetDatabase } from '../storage/database';
import { FakeSheetsClient } from './FakeSheetsClient';
import { setUpNewBudget } from './setUpNewBudget';
import { createSyncEngine } from './syncEngine';

let database: BudgetDatabase;
let client: FakeSheetsClient;
beforeEach(() => {
  database = new BudgetDatabase(`test-${crypto.randomUUID()}`);
  client = new FakeSheetsClient();
});
afterEach(async () => {
  await database.delete();
});

describe('setUpNewBudget', () => {
  it('creates the sheet, sets the payday, adds a biweekly paycheck, and syncs it all', async () => {
    const options = {
      client,
      database,
      userEmail: 'nate@example.com',
      now: new Date('2026-12-01T09:00:00Z'),
    };
    const spreadsheetId = await setUpNewBudget(
      { nextPayday: '2026-12-18', paycheckCents: 320000 },
      options,
    );

    expect((await database.settings.get('anchorPayday'))?.value).toBe('2026-12-18');
    expect((await database.settings.get('budgetStartDate'))?.value).toBe('2026-12-18');
    const [paycheck] = await database.incomeSources.toArray();
    expect(paycheck).toMatchObject({
      source: 'paycheck',
      amountCents: 320000,
      schedule: { kind: 'interval', every: 2, unit: 'week', startDate: '2026-12-18' },
    });

    await createSyncEngine({ database, client, spreadsheetId }).push();
    expect(client.tab(spreadsheetId, 'Income')).toHaveLength(2);
    expect(
      client
        .tab(spreadsheetId, 'Settings')
        .some((row) => row[0] === 'anchorPayday' && row[1] === '2026-12-18'),
    ).toBe(true);
    expect(
      client
        .tab(spreadsheetId, 'Settings')
        .some((row) => row[0] === 'budgetStartDate' && row[1] === '2026-12-18'),
    ).toBe(true);
  });
});
