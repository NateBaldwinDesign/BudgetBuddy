import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  BillSchema,
  ENTITY_NAMES,
  ENTITY_SCHEMAS,
  IncomeSourceSchema,
  PayPeriodSchema,
  type EntityName,
} from '../schemas';
import { BudgetDatabase } from '../storage/database';
import { saveEntity } from '../storage/saveEntity';
import { buildTabSetups } from '../sync/createBudgetSpreadsheet';
import { FakeSheetsClient } from '../sync/FakeSheetsClient';
import { SHEET_TABS } from '../sync/sheetTabs';
import { createSyncEngine } from '../sync/syncEngine';
import { applyPayCalendarDates, previewPayCalendarDates } from './payCalendarActions';
import { usePayPeriodsStore } from './entityStores';

const TODAY = '2026-12-14';
const meta = { updatedAt: '2026-12-01T00:00:00.000Z', updatedBy: '', deleted: false };
let database: BudgetDatabase;
const options = () => ({ database });
const dates = ['2027-01-01', '2027-01-15', '2027-01-29'];

async function snapshot() {
  return Promise.all(
    [...ENTITY_NAMES, 'outbox' as const].map(async (name) => [
      name,
      await database.table(name).toArray(),
    ]),
  );
}

beforeEach(async () => {
  usePayPeriodsStore.setState({ byId: {} });
  database = new BudgetDatabase(`calendar-${crypto.randomUUID()}`);
  for (const [startDate, endDate] of [
    ['2026-12-04', '2026-12-17'],
    ['2026-12-18', '2026-12-31'],
    ['2027-01-01', '2027-01-14'],
    ['2027-01-15', '2027-01-28'],
  ]) {
    await database.payPeriods.put(
      PayPeriodSchema.parse({ ...meta, id: `pay-${startDate}`, startDate, endDate }),
    );
  }
});

afterEach(async () => {
  await database.delete();
});

describe('pay calendar safety', () => {
  it('syncs only approved calendar changes without altering existing spreadsheet budgets', async () => {
    const client = new FakeSheetsClient();
    const spreadsheetId = await client.createSpreadsheet('Calendar safety test', buildTabSetups());
    const engine = createSyncEngine({ database, client, spreadsheetId });
    for (const period of await database.payPeriods.toArray())
      await saveEntity('payPeriods', period, { database });
    await saveEntity(
      'billOccurrences',
      {
        id: 'rent_2026-12-10',
        itemId: 'rent',
        itemKind: 'bill',
        name: 'Rent',
        categoryId: 'home',
        dueDate: '2026-12-10',
        originalDueDate: '2026-12-10',
        periodId: 'pay-2026-12-04',
        plannedAmountCents: 100000,
        isPaid: true,
        locked: true,
      },
      { database },
    );
    await saveEntity(
      'incomeEntries',
      {
        id: 'salary_2026-12-04',
        source: 'paycheck',
        name: 'Paycheck',
        date: '2026-12-04',
        periodId: 'pay-2026-12-04',
        expectedCents: 320000,
        actualCents: 320000,
        isReceived: true,
      },
      { database },
    );
    await saveEntity(
      'purchases',
      {
        id: 'groceries',
        date: '2026-12-10',
        amountCents: 4000,
        periodId: 'pay-2026-12-04',
      },
      { database },
    );
    await engine.push();
    const protectedTabs = [
      SHEET_TABS.billOccurrences.title,
      SHEET_TABS.incomeEntries.title,
      SHEET_TABS.purchases.title,
    ];
    const before = structuredClone(protectedTabs.map((title) => client.tab(spreadsheetId, title)));
    const december = structuredClone(
      client.tab(spreadsheetId, SHEET_TABS.payPeriods.title).slice(0, 3),
    );
    const preview = await previewPayCalendarDates(dates, 2027, TODAY, options());
    await applyPayCalendarDates(preview, TODAY, options());
    await engine.push();
    expect(protectedTabs.map((title) => client.tab(spreadsheetId, title))).toEqual(before);
    const periodRows = client.tab(spreadsheetId, SHEET_TABS.payPeriods.title);
    expect(periodRows.slice(0, 3)).toEqual(december);
    const ids = periodRows.slice(1).map((row) => row[0]);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('previews without writes and applies only reviewed changes, leaving December byte-for-byte intact', async () => {
    await database.billOccurrences.put({
      ...meta,
      id: 'rent_2026-12-10',
      itemId: 'rent',
      itemKind: 'bill',
      name: 'Rent',
      categoryId: 'home',
      dueDate: '2026-12-10',
      originalDueDate: '2026-12-10',
      periodId: 'pay-2026-12-04',
      plannedAmountCents: 100000,
      actualAmountCents: 100000,
      isPaid: true,
      paidDate: '2026-12-04',
      paidBy: 'auto',
      locked: true,
      notes: '',
      plannedPayoff: false,
    });
    const december = await database.payPeriods
      .filter((period) => period.startDate.startsWith('2026-'))
      .toArray();
    const bills = await database.billOccurrences.toArray();
    const before = await snapshot();
    const preview = await previewPayCalendarDates(dates, 2027, TODAY, options());
    expect(preview.problems).toEqual([]);
    expect(await snapshot()).toEqual(before);
    await applyPayCalendarDates(preview, TODAY, options());
    expect(
      await database.payPeriods.filter((period) => period.startDate.startsWith('2026-')).toArray(),
    ).toEqual(december);
    expect(await database.billOccurrences.toArray()).toEqual(bills);
    expect(await database.payPeriods.get('pay-2027-01-29')).toMatchObject({
      startDate: '2027-01-29',
      endDate: '2027-02-11',
      deleted: false,
    });
    expect((await database.outbox.toArray()).map((entry) => entry.entity)).toEqual(['payPeriods']);
  });

  it('is a true no-op when the same calendar is imported twice', async () => {
    await applyPayCalendarDates(
      await previewPayCalendarDates(dates, 2027, TODAY, options()),
      TODAY,
      options(),
    );
    const before = await snapshot();
    const preview = await previewPayCalendarDates(dates, 2027, TODAY, options());
    expect(preview.save).toEqual([]);
    expect(preview.remove).toEqual([]);
    await applyPayCalendarDates(preview, TODAY, options());
    expect(await snapshot()).toEqual(before);
  });

  it.each([
    [
      'billOccurrences',
      {
        itemId: 'rent',
        itemKind: 'bill',
        name: 'Rent',
        categoryId: 'home',
        dueDate: '2027-01-20',
        originalDueDate: '2027-01-20',
        plannedAmountCents: 10000,
        isPaid: true,
        locked: true,
      },
    ],
    [
      'incomeEntries',
      {
        source: 'paycheck',
        name: 'Paycheck',
        date: '2027-01-15',
        expectedCents: 10000,
        isReceived: false,
      },
    ],
    ['purchases', { date: '2027-01-20', amountCents: 1000 }],
    ['spendingLimits', { allowanceId: 'groceries', amountCents: 1000 }],
    ['savingsActivity', { goalId: 'holiday', date: '2027-01-20', amountCents: 1000 }],
    ['miniBudgetFunding', { allowanceId: 'holiday', source: 'paycheck', amountCents: 1000 }],
    ['moneyLocations', { nickname: 'Checking', balanceCents: 1000 }],
  ] satisfies [EntityName, Record<string, unknown>][])(
    'blocks changes to a period referenced by %s',
    async (entity, fields) => {
      await database.table(entity).put(
        ENTITY_SCHEMAS[entity].parse({
          ...meta,
          id: 'existing',
          periodId: 'pay-2027-01-15',
          ...fields,
        }),
      );
      const before = await snapshot();
      const preview = await previewPayCalendarDates(
        ['2027-01-01', '2027-01-16'],
        2027,
        TODAY,
        options(),
      );
      expect(preview.problems.join(' ')).toMatch(/existing budget/);
      await expect(applyPayCalendarDates(preview, TODAY, options())).rejects.toThrow(
        /existing budget/,
      );
      expect(await snapshot()).toEqual(before);
    },
  );

  it('protects period-level corrections even without linked entries', async () => {
    await database.payPeriods.update('pay-2027-01-15', { balanceCorrectionCents: 0 });
    const preview = await previewPayCalendarDates(
      ['2027-01-01', '2027-01-16'],
      2027,
      TODAY,
      options(),
    );
    expect(preview.problems.join(' ')).toMatch(/existing budget/);
  });

  it('does not resurrect a previously deleted period', async () => {
    await database.payPeriods.add(
      PayPeriodSchema.parse({
        ...meta,
        id: 'pay-2027-01-29',
        startDate: '2027-01-29',
        endDate: '2027-02-11',
        deleted: true,
      }),
    );
    const preview = await previewPayCalendarDates(dates, 2027, TODAY, options());
    expect(preview.problems.join(' ')).toMatch(/removed/);
  });

  it('rejects a stale preview if another edit arrives before confirmation', async () => {
    const preview = await previewPayCalendarDates(dates, 2027, TODAY, options());
    await saveEntity('settings', { id: 'payPeriodDays', value: '15' }, { database });
    const before = await snapshot();
    await expect(applyPayCalendarDates(preview, TODAY, options())).rejects.toThrow(
      /review.*again/i,
    );
    expect(await snapshot()).toEqual(before);
  });

  it('previews and creates new scheduled entries once without changing existing entries', async () => {
    await database.incomeSources.put(
      IncomeSourceSchema.parse({
        ...meta,
        id: 'salary',
        name: 'Paycheck',
        source: 'paycheck',
        amountCents: 320000,
        schedule: { kind: 'interval', every: 2, unit: 'week', startDate: '2026-12-04' },
      }),
    );
    await database.bills.put(
      BillSchema.parse({
        ...meta,
        id: 'rent',
        name: 'Rent',
        type: 'bill',
        categoryId: 'home',
        amountKind: 'fixed',
        amountCents: 100000,
        autoPay: false,
        graceDays: 0,
        schedule: { kind: 'monthlyOnDay', day: 1 },
      }),
    );
    const preview = await previewPayCalendarDates(dates, 2027, TODAY, options());
    expect(preview.income).toMatchObject([{ date: '2027-01-29', expectedCents: 320000 }]);
    expect(preview.bills).toMatchObject([{ dueDate: '2027-02-01', plannedAmountCents: 100000 }]);
    await applyPayCalendarDates(preview, TODAY, options());
    expect(await database.incomeEntries.count()).toBe(1);
    expect(await database.billOccurrences.count()).toBe(1);
    const repeated = await previewPayCalendarDates(dates, 2027, TODAY, options());
    expect(repeated.problems).toEqual([]);
    expect(repeated.income).toEqual([]);
    expect(repeated.bills).toEqual([]);
  });

  it('rolls back periods and income too when saving a new bill fails', async () => {
    await database.incomeSources.put(
      IncomeSourceSchema.parse({
        ...meta,
        id: 'salary',
        name: 'Paycheck',
        source: 'paycheck',
        amountCents: 320000,
        schedule: { kind: 'interval', every: 2, unit: 'week', startDate: '2026-12-04' },
      }),
    );
    await database.bills.put(
      BillSchema.parse({
        ...meta,
        id: 'rent',
        name: 'Rent',
        type: 'bill',
        categoryId: 'home',
        amountKind: 'fixed',
        amountCents: 100000,
        autoPay: false,
        graceDays: 0,
        schedule: { kind: 'monthlyOnDay', day: 1 },
      }),
    );
    const preview = await previewPayCalendarDates(dates, 2027, TODAY, options());
    const before = await snapshot();
    const failBillWrite = () => {
      throw new Error('Storage unavailable');
    };
    database.billOccurrences.hook('creating', failBillWrite);
    await expect(applyPayCalendarDates(preview, TODAY, options())).rejects.toThrow(
      'Storage unavailable',
    );
    database.billOccurrences.hook('creating').unsubscribe(failBillWrite);
    expect(await snapshot()).toEqual(before);
    expect(usePayPeriodsStore.getState().byId).toEqual({});
  });

  it('blocks changes that would redistribute a monthly allowance on an unchanged paycheck', async () => {
    await saveEntity('allowances', { id: 'food', name: 'Food', frequency: 'month' }, { database });
    const preview = await previewPayCalendarDates(dates, 2027, TODAY, options());
    expect(preview.problems.join(' ')).toMatch(/monthly budget/);
  });

  it('rejects confirmation after the date changes', async () => {
    const preview = await previewPayCalendarDates(dates, 2027, TODAY, options());
    const before = await snapshot();
    await expect(applyPayCalendarDates(preview, '2026-12-15', options())).rejects.toThrow(
      /review.*again/i,
    );
    expect(await snapshot()).toEqual(before);
  });

  it('rolls back every row and outbox entry if any write fails', async () => {
    const preview = await previewPayCalendarDates(
      ['2027-01-01', '2027-01-16', '2027-01-30'],
      2027,
      TODAY,
      options(),
    );
    const before = await snapshot();
    let writes = 0;
    const failSecondWrite = () => {
      if (++writes === 2) throw new Error('Storage unavailable');
    };
    database.outbox.hook('creating', failSecondWrite);
    await expect(applyPayCalendarDates(preview, TODAY, options())).rejects.toThrow(
      'Storage unavailable',
    );
    database.outbox.hook('creating').unsubscribe(failSecondWrite);
    expect(await snapshot()).toEqual(before);
    expect(usePayPeriodsStore.getState().byId).toEqual({});
  });
});
