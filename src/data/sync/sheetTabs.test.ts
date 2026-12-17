import { describe, expect, it } from 'vitest';
import { buildTabSetups } from './createBudgetSpreadsheet';
import { ENTITY_SCHEMAS } from '../schemas';
import { cellsToRow, describeField, rowToCells, SHEET_TABS } from './sheetTabs';

const bill = {
  id: 'bill1',
  updatedAt: '2026-12-04T10:00:00.000Z',
  updatedBy: 'nate@example.com',
  deleted: false,
  name: 'Rocky Mountain Power',
  type: 'bill' as const,
  categoryId: 'cat1',
  amountCents: 12050,
  amountKind: 'estimated' as const,
  autoPay: true,
  graceDays: 5,
  schedule: { kind: 'monthlyOnDay' as const, day: 21 },
  endDate: null,
  notes: '',
  active: true,
  paymentUrl: '',
};
const context = {
  categoryNameById: { cat1: 'Utilities', cards: 'Credit cards' },
  allowanceById: { payoff: { name: 'Card payoff', categoryId: 'cards' } },
};
const billHeaders = SHEET_TABS.bills.columns.map((column) => column.header);

describe('sheet tab mapping', () => {
  it('round-trips complete allowance funding commands through reordered JSON headers', () => {
    const command = {
      id: 'change1',
      updatedAt: bill.updatedAt,
      updatedBy: bill.updatedBy,
      deleted: false,
      proposal: {
        destinationPeriodId: 'p2',
        effectiveDate: '2026-12-18',
        scope: 'future' as const,
        placement: 'last' as const,
        resolves: ['old-change'],
        entries: [
          {
            allowanceId: 'food',
            windowId: 'window1',
            month: '2026-12',
            sourcePeriodId: 'p1',
            amountCents: 1000,
            protectedCents: 200,
            movableCents: 800,
            legacyPaycheck: 'first' as const,
            parentChangeId: 'old-change',
            purchases: [
              {
                purchaseId: 'purchase1',
                date: '2026-12-05',
                periodId: 'p1',
                amountCents: 300,
                updatedAt: bill.updatedAt,
                coverage: [{ windowId: 'window1', periodId: 'p1', amountCents: 200 }],
                directCents: 100,
              },
            ],
          },
        ],
      },
    };
    const tab = SHEET_TABS.allowanceFundingChanges;
    expect(tab.title).toBe('Allowance Funding Changes');
    expect(tab.createIfMissing).toBe(true);
    expect(tab.columns.map((column) => column.header)).toEqual([
      'ID',
      'Proposal',
      'Updated',
      'Updated By',
      'Deleted',
    ]);
    const headers = tab.columns.map((column) => column.header).reverse();
    const cells = rowToCells('allowanceFundingChanges', command, headers, context);
    expect(cells[headers.indexOf('Proposal')]).toBe(JSON.stringify(command.proposal));
    expect(cellsToRow('allowanceFundingChanges', headers, cells)).toEqual({
      ok: true,
      row: command,
    });
    for (const proposal of [
      'not-json',
      '{}',
      JSON.stringify({ ...command.proposal, entries: [] }),
    ]) {
      const result = cellsToRow(
        'allowanceFundingChanges',
        ['ID', 'Proposal'],
        ['change1', proposal],
      );
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.message).toContain('Proposal');
    }
  });

  it('appends purchase coverage after all existing headers and validates its JSON', () => {
    const headers = SHEET_TABS.purchases.columns.map((column) => column.header);
    expect(headers.slice(-4)).toEqual(['Updated', 'Updated By', 'Deleted', 'Allowance Coverage']);
    const row = ENTITY_SCHEMAS.purchases.parse({
      id: 'purchase1',
      updatedAt: bill.updatedAt,
      updatedBy: bill.updatedBy,
      deleted: false,
      date: '2026-12-05',
      amountCents: 300,
      periodId: 'p1',
      allowanceCoverage: {
        changeId: 'change1',
        windowId: null,
        coveredCents: 200,
        directCents: 100,
      },
    });
    const reordered = headers.toReversed();
    expect(
      cellsToRow('purchases', reordered, rowToCells('purchases', row, reordered, context)),
    ).toEqual({ ok: true, row });
    const legacyHeaders = ['ID', 'Date', 'Amount', 'Pay Period'];
    expect(
      cellsToRow('purchases', legacyHeaders, ['purchase1', '2026-12-05', 3, 'p1']),
    ).toMatchObject({ ok: true });
    for (const coverage of ['not-json', '{"coveredCents":-1}']) {
      expect(
        cellsToRow(
          'purchases',
          [...legacyHeaders, 'Allowance Coverage'],
          ['purchase1', '2026-12-05', 3, 'p1', coverage],
        ).ok,
      ).toBe(false);
    }
  });

  it('round-trips planned and previously transferred savings through the new auto-created tab', () => {
    const headers = SHEET_TABS.savingsPlans.columns.map((column) => column.header).reverse();
    const plan = {
      id: 'plan1',
      goalId: 'trip',
      periodId: 'p1',
      amountCents: 3000,
      transferredCents: 2000,
      transferredLots: [
        { date: '2026-12-01', cents: 1000 },
        { date: '2026-12-10', cents: 1000 },
      ],
      isTransferred: false,
      date: '2026-12-10',
      note: 'Trip',
      updatedAt: bill.updatedAt,
      updatedBy: bill.updatedBy,
      deleted: false,
    };
    expect(SHEET_TABS.savingsPlans.createIfMissing).toBe(true);
    expect(
      cellsToRow('savingsPlans', headers, rowToCells('savingsPlans', plan, headers, context)),
    ).toEqual({ ok: true, row: plan });
  });

  it.each(['not-json', '[{"date":"2026-12-01","cents":0}]', '[{"date":"2026-02-30","cents":100}]'])(
    'surfaces malformed transfer lots %s',
    (lots) => {
      const result = cellsToRow(
        'savingsPlans',
        ['ID', 'Goal ID', 'Pay Period', 'Amount', 'Date', 'Transferred Lots'],
        ['plan', 'goal', 'p', 10, '2026-12-01', lots],
      );
      expect(result).toMatchObject({ ok: false });
      if (!result.ok) expect(result.message).toContain('Transferred Lots');
    },
  );

  it('reads legacy funding as untracked and round-trips the appended transfer fields', () => {
    const headers = ['ID', 'Allowance ID', 'From', 'Pay Period', 'Amount'];
    expect(
      cellsToRow('miniBudgetFunding', headers, ['fund1', 'trip', 'Paycheck', 'p1', 30]),
    ).toMatchObject({
      ok: true,
      row: { amountCents: 3000, transferStatus: 'untracked', transferredCents: 0 },
    });
    const trackedHeaders = SHEET_TABS.miniBudgetFunding.columns.map((column) => column.header);
    const funding = ENTITY_SCHEMAS.miniBudgetFunding.parse({
      id: 'fund1',
      allowanceId: 'trip',
      source: 'paycheck' as const,
      periodId: 'p1',
      goalId: null,
      amountCents: 3000,
      transferredCents: 2000,
      transferStatus: 'planned' as const,
      updatedAt: bill.updatedAt,
      updatedBy: bill.updatedBy,
      deleted: false,
    });
    expect(
      cellsToRow(
        'miniBudgetFunding',
        trackedHeaders,
        rowToCells('miniBudgetFunding', funding, trackedHeaders, context),
      ),
    ).toEqual({ ok: true, row: funding });
    expect(
      trackedHeaders.slice(
        trackedHeaders.indexOf('Deleted') + 1,
        trackedHeaders.indexOf('Deleted') + 3,
      ),
    ).toEqual(['Transfer Status', 'Transferred Amount']);
  });

  describe('ledger JSON columns', () => {
    it('round-trips releases and link history in reordered headers', () => {
      const release = ENTITY_SCHEMAS.miniBudgetReleases.parse({
        id: 'release',
        updatedAt: bill.updatedAt,
        updatedBy: bill.updatedBy,
        allowanceId: 'mini',
        date: '2026-12-01',
        amountCents: 150,
        destination: 'savings',
        goalId: 'goal',
        sources: [
          { fundingId: 'first', cents: 100 },
          { fundingId: 'second', cents: 50 },
        ],
      });
      const headers = SHEET_TABS.miniBudgetReleases.columns
        .map((column) => column.header)
        .reverse();
      const cells = rowToCells('miniBudgetReleases', release, headers, context);
      expect(typeof cells[headers.indexOf('Sources')]).toBe('string');
      expect(cellsToRow('miniBudgetReleases', headers, cells)).toEqual({ ok: true, row: release });
      const link = ENTITY_SCHEMAS.miniBudgetSavingsLinks.parse({
        id: 'link',
        updatedAt: bill.updatedAt,
        updatedBy: bill.updatedBy,
        allowanceId: 'mini',
        goalId: 'goal',
        linkedDate: '2026-12-01',
        unlinkedDate: '2026-12-10',
        preservedPurchaseIds: ['purchase'],
      });
      const linkHeaders = SHEET_TABS.miniBudgetSavingsLinks.columns.map((column) => column.header);
      expect(
        cellsToRow(
          'miniBudgetSavingsLinks',
          linkHeaders,
          rowToCells('miniBudgetSavingsLinks', link, linkHeaders, context),
        ),
      ).toEqual({ ok: true, row: link });
    });

    it.each(['not-json', '{"wrong":true}', '[""]', ['purchase']])(
      'surfaces malformed/non-string JSON %j',
      (value) => {
        const result = cellsToRow(
          'allowances',
          ['ID', 'Name', 'Other Money Excluded Purchase IDs'],
          ['mini', 'Trip', value],
        );
        expect(result).toMatchObject({ ok: false });
        if (!result.ok) expect(result.message).toContain('Other Money Excluded Purchase IDs');
      },
    );
  });

  it('writes plain-English cells: dollars, readable choices, category and schedule names', () => {
    const cells = rowToCells('bills', bill, billHeaders, context);
    const byHeader = Object.fromEntries(billHeaders.map((header, index) => [header, cells[index]]));
    expect(byHeader).toMatchObject({
      ID: 'bill1',
      'Name / Company': 'Rocky Mountain Power',
      Type: 'Bill',
      Category: 'Utilities',
      Amount: 120.5,
      'Fixed or Estimated': 'Estimated',
      'Auto Pay?': true,
      Schedule: 'Monthly on the 21st',
      'End Date': '',
      Deleted: false,
    });
  });

  it('reads back exactly what it wrote', () => {
    const cells = rowToCells('bills', bill, billHeaders, context);
    expect(cellsToRow('bills', billHeaders, cells)).toEqual({ ok: true, row: bill });
  });

  it('finds columns by header, so reordered columns still work', () => {
    const reversed = [...billHeaders].reverse();
    const cells = rowToCells('bills', bill, reversed, context);
    expect(cellsToRow('bills', reversed, cells)).toEqual({ ok: true, row: bill });
  });

  it('keeps cells in columns the app does not know about', () => {
    const headers = [...billHeaders, 'Our notes'];
    const cells = rowToCells('bills', bill, headers, context, [
      ...Array<string>(billHeaders.length).fill(''),
      'keep me',
    ]);
    expect(cells.at(-1)).toBe('keep me');
  });

  it('understands values typed by hand in the sheet', () => {
    const headers = [
      'ID',
      'Date',
      'Amount',
      'Category ID',
      'Pay Period',
      'Note',
      'Deleted',
      'Updated',
      'Updated By',
    ];
    const result = cellsToRow('purchases', headers, [
      'p1',
      '12/5/2026',
      '$1,200.50',
      'cat1',
      'pp1',
      'Costco',
      'no',
      '',
      '',
    ]);
    expect(result).toMatchObject({
      ok: true,
      row: { date: '2026-12-05', amountCents: 120050, deleted: false },
    });
  });

  it('reports rows that do not make sense instead of crashing', () => {
    const headers = ['ID', 'Date', 'Amount', 'Category ID', 'Pay Period'];
    const result = cellsToRow('purchases', headers, ['p1', 'someday', 'lots', 'cat1', 'pp1']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.message).toMatch(/Date|Amount/);
  });

  it('has an ID column first on every tab', () => {
    for (const tab of Object.values(SHEET_TABS)) expect(tab.columns[0]?.field).toBe('id');
  });
});

describe('describeField', () => {
  it('gives the sheet header and a readable value', () => {
    expect(describeField('bills', 'amountCents', 12050)).toEqual({
      label: 'Amount',
      value: '$120.50',
    });
    expect(describeField('bills', 'autoPay', true)).toEqual({ label: 'Auto Pay?', value: 'Yes' });
    expect(describeField('bills', 'type', 'plannedExpense')).toEqual({
      label: 'Type',
      value: 'Planned expense',
    });
    expect(describeField('bills', 'endDate', null)).toEqual({
      label: 'End Date',
      value: '(blank)',
    });
  });

  describe('purchases and allowances', () => {
    const purchase = {
      id: 'p1',
      updatedAt: '2026-12-04T10:00:00.000Z',
      updatedBy: 'nate@example.com',
      deleted: false,
      date: '2026-12-05',
      amountCents: 2500,
      allowanceId: 'payoff',
      periodId: 'period1',
      note: '',
      enteredBy: 'nate@example.com',
      miniBudgetLineId: null,
      merchant: '',
      splitId: null,
    };

    it('writes the allowance name and its category name', () => {
      const headers = SHEET_TABS.purchases.columns.map((column) => column.header);
      const cells = rowToCells('purchases', purchase, headers, context);
      const byHeader = Object.fromEntries(headers.map((header, index) => [header, cells[index]]));
      expect(byHeader).toMatchObject({
        Allowance: 'Card payoff',
        'Allowance ID': 'payoff',
        Category: 'Credit cards',
      });
      expect(cellsToRow('purchases', headers, cells)).toEqual({ ok: true, row: purchase });
    });

    it('reads rows from older sheets, where the allowance was in "Category ID"', () => {
      const headers = ['ID', 'Date', 'Amount', 'Category ID', 'Pay Period', 'Allowance ID'];
      const cells = ['p1', '2026-12-05', 25, 'groceries', 'period1', ''];
      expect(cellsToRow('purchases', headers, cells)).toMatchObject({
        ok: true,
        row: { allowanceId: 'groceries' },
      });
      expect(cellsToRow('purchases', headers, [...cells.slice(0, 5), 'payoff'])).toMatchObject({
        ok: true,
        row: { allowanceId: 'payoff' },
      });
    });

    it('leaves the old "Category ID" cells as they were and never adds that column', () => {
      const headers = ['ID', 'Category ID', 'Allowance ID'];
      expect(rowToCells('purchases', purchase, headers, context, ['', 'old', ''])).toEqual([
        'p1',
        'old',
        'payoff',
      ]);
      const purchasesSetup = buildTabSetups().find((tab) => tab.title === 'Purchases');
      expect(purchasesSetup?.headers).not.toContain('Category ID');
    });
  });
});
