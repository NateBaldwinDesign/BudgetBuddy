import { addDays as addDaysToDate } from 'date-fns';
import { describeSchedule } from '../../functions/describeSchedule';
import { parseMoneyInput } from '../../functions/parseMoneyInput';
import { isPlainDate, toPlainDate } from '../../functions/plainDate';
import { ENTITY_SCHEMAS, ScheduleSchema, type EntityName, type EntityOf } from '../schemas';

type ColumnType = 'text' | 'money' | 'date' | 'boolean' | 'number' | 'schedule' | 'choice' | 'json';

export interface SheetColumn {
  header: string;
  /** Entity field. Read-only "helper" columns (readable names) use a computed value instead. */
  field: string;
  type: ColumnType;
  choices?: Record<string, string>;
  /** Written by the app for readability; ignored when reading. */
  computed?: (row: Record<string, unknown>, context: SheetContext) => string;
  /**
   * An old column kept only so older sheets still read correctly. Used when the field's current
   * column is blank; never written, and never added to sheets that don't already have it.
   */
  legacy?: boolean;
}

export interface SheetContext {
  categoryNameById: Record<string, string>;
  allowanceById: Record<string, { name: string; categoryId: string | null }>;
}

export interface TabDefinition {
  entity: EntityName;
  title: string;
  columns: SheetColumn[];
  /** Added to the spreadsheet automatically when missing (tabs introduced after launch). */
  createIfMissing?: boolean;
}

const FIRST_COLUMN: SheetColumn = { header: 'ID', field: 'id', type: 'text' };
const LAST_COLUMNS: SheetColumn[] = [
  { header: 'Updated', field: 'updatedAt', type: 'text' },
  { header: 'Updated By', field: 'updatedBy', type: 'text' },
  { header: 'Deleted', field: 'deleted', type: 'boolean' },
];
const UNKNOWN_UPDATE_TIME = '1970-01-01T00:00:00.000Z';

const categoryNameColumn: SheetColumn = {
  header: 'Category',
  field: '',
  type: 'text',
  computed: (row, context) => context.categoryNameById[String(row.categoryId)] ?? '',
};
const allowanceColumns: SheetColumn[] = [
  {
    header: 'Allowance',
    field: '',
    type: 'text',
    computed: (row, context) => context.allowanceById[String(row.allowanceId)]?.name ?? '',
  },
  { header: 'Allowance ID', field: 'allowanceId', type: 'text' },
];
/** The category of the row's allowance (purchases and limits point at an allowance). */
const allowanceCategoryColumn: SheetColumn = {
  header: 'Category',
  field: '',
  type: 'text',
  computed: (row, context) => {
    const categoryId = context.allowanceById[String(row.allowanceId)]?.categoryId;
    return categoryId ? (context.categoryNameById[categoryId] ?? '') : '';
  },
};
/** Before allowances were their own list, purchases and limits stored the allowance here. */
const legacyAllowanceColumn: SheetColumn = {
  header: 'Category ID',
  field: 'allowanceId',
  type: 'text',
  legacy: true,
};
const scheduleColumns: SheetColumn[] = [
  {
    header: 'Schedule',
    field: '',
    type: 'text',
    computed: (row) => {
      const parsed = ScheduleSchema.safeParse(row.schedule);
      return parsed.success ? describeSchedule(parsed.data) : '';
    },
  },
  { header: 'Schedule Details', field: 'schedule', type: 'schedule' },
];
const AMOUNT_KIND = { fixed: 'Fixed', estimated: 'Estimated' };
const INCOME_SOURCE_LABELS = {
  paycheck: 'Paycheck',
  venmo: 'Venmo',
  bakery: 'Bakery',
  farmStand: 'Farm stand',
  market: 'Market',
  other: 'Other',
};

const NAME_COLUMN: SheetColumn = { header: 'Name / Company', field: 'name', type: 'text' };
const scheduledCostColumns: SheetColumn[] = [
  NAME_COLUMN,
  categoryNameColumn,
  { header: 'Category ID', field: 'categoryId', type: 'text' },
  { header: 'Fixed or Estimated', field: 'amountKind', type: 'choice', choices: AMOUNT_KIND },
  { header: 'Auto Pay?', field: 'autoPay', type: 'boolean' },
  { header: 'Grace Days', field: 'graceDays', type: 'number' },
  ...scheduleColumns,
  { header: 'End Date', field: 'endDate', type: 'date' },
  { header: 'Notes', field: 'notes', type: 'text' },
  { header: 'Active', field: 'active', type: 'boolean' },
  { header: 'Payment Website', field: 'paymentUrl', type: 'text' },
];

function tab(
  entity: EntityName,
  title: string,
  columns: SheetColumn[],
  appendedColumns: SheetColumn[] = [],
): TabDefinition {
  return {
    entity,
    title,
    columns: [FIRST_COLUMN, ...columns, ...LAST_COLUMNS, ...appendedColumns],
  };
}

/** How each entity is laid out in its Google Sheet tab (plain-English headers, one row per item). */
export const SHEET_TABS: Record<EntityName, TabDefinition> = {
  bills: tab('bills', 'Bills', [
    NAME_COLUMN,
    {
      header: 'Type',
      field: 'type',
      type: 'choice',
      choices: { bill: 'Bill', plannedExpense: 'Planned expense' },
    },
    { header: 'Amount', field: 'amountCents', type: 'money' },
    ...scheduledCostColumns.slice(1),
  ]),
  debts: tab('debts', 'Debts', [
    ...scheduledCostColumns,
    { header: 'Balance', field: 'balanceCents', type: 'money' },
    { header: 'APR %', field: 'aprPercent', type: 'number' },
    { header: 'Minimum Payment', field: 'minimumPaymentCents', type: 'money' },
    { header: 'Planned Payment', field: 'plannedPaymentCents', type: 'money' },
  ]),
  incomeSources: tab('incomeSources', 'Income', [
    { header: 'Name', field: 'name', type: 'text' },
    { header: 'Source', field: 'source', type: 'choice', choices: INCOME_SOURCE_LABELS },
    { header: 'Amount', field: 'amountCents', type: 'money' },
    ...scheduleColumns,
    { header: 'End Date', field: 'endDate', type: 'date' },
    { header: 'Notes', field: 'notes', type: 'text' },
    { header: 'Active', field: 'active', type: 'boolean' },
  ]),
  payPeriods: tab('payPeriods', 'Pay Periods', [
    { header: 'Paycheck Date', field: 'startDate', type: 'date' },
    { header: 'End Date', field: 'endDate', type: 'date' },
    {
      header: 'Leftover Choice',
      field: 'leftoverChoice',
      type: 'choice',
      choices: { rolled: 'Rolled over', saved: 'Saved', left: 'Left' },
    },
    { header: 'Leftover Amount', field: 'leftoverAmountCents', type: 'money' },
    {
      header: 'Status',
      field: 'status',
      type: 'choice',
      choices: { open: 'Open', closed: 'Closed' },
    },
    { header: 'From Last Paycheck (Corrected)', field: 'carryoverCents', type: 'money' },
    { header: 'Balance Correction', field: 'balanceCorrectionCents', type: 'money' },
  ]),
  billOccurrences: tab('billOccurrences', 'Scheduled Bills', [
    { header: 'Item ID', field: 'itemId', type: 'text' },
    { header: 'Kind', field: 'itemKind', type: 'choice', choices: { bill: 'Bill', debt: 'Debt' } },
    { header: 'Name', field: 'name', type: 'text' },
    categoryNameColumn,
    { header: 'Category ID', field: 'categoryId', type: 'text' },
    { header: 'Due Date', field: 'dueDate', type: 'date' },
    { header: 'Original Due Date', field: 'originalDueDate', type: 'date' },
    { header: 'Pay Period', field: 'periodId', type: 'text' },
    { header: 'Planned Amount', field: 'plannedAmountCents', type: 'money' },
    { header: 'Actual Amount', field: 'actualAmountCents', type: 'money' },
    { header: 'Paid?', field: 'isPaid', type: 'boolean' },
    { header: 'Date Paid', field: 'paidDate', type: 'date' },
    { header: 'Paid By', field: 'paidBy', type: 'text' },
    { header: 'Locked', field: 'locked', type: 'boolean' },
    { header: 'Notes', field: 'notes', type: 'text' },
    { header: 'Payoff Planned?', field: 'plannedPayoff', type: 'boolean' },
  ]),
  incomeEntries: tab('incomeEntries', 'Income Received', [
    { header: 'Source ID', field: 'sourceId', type: 'text' },
    { header: 'Source', field: 'source', type: 'choice', choices: INCOME_SOURCE_LABELS },
    { header: 'Name', field: 'name', type: 'text' },
    { header: 'Date', field: 'date', type: 'date' },
    { header: 'Pay Period', field: 'periodId', type: 'text' },
    { header: 'Expected', field: 'expectedCents', type: 'money' },
    { header: 'Actual', field: 'actualCents', type: 'money' },
    { header: 'Received?', field: 'isReceived', type: 'boolean' },
    { header: 'Notes', field: 'notes', type: 'text' },
  ]),
  purchases: tab(
    'purchases',
    'Purchases',
    [
      { header: 'Date', field: 'date', type: 'date' },
      { header: 'Amount', field: 'amountCents', type: 'money' },
      allowanceCategoryColumn,
      legacyAllowanceColumn,
      { header: 'Pay Period', field: 'periodId', type: 'text' },
      { header: 'Note', field: 'note', type: 'text' },
      { header: 'Entered By', field: 'enteredBy', type: 'text' },
      ...allowanceColumns,
      { header: 'Mini Budget Line ID', field: 'miniBudgetLineId', type: 'text' },
      { header: 'Merchant', field: 'merchant', type: 'text' },
      { header: 'Split ID', field: 'splitId', type: 'text' },
    ],
    [{ header: 'Allowance Coverage', field: 'allowanceCoverage', type: 'json' }],
  ),
  allowanceFundingChanges: {
    ...tab('allowanceFundingChanges', 'Allowance Funding Changes', [
      { header: 'Proposal', field: 'proposal', type: 'json' },
    ]),
    createIfMissing: true,
  },
  spendingLimits: tab('spendingLimits', 'Spending Limits', [
    allowanceCategoryColumn,
    legacyAllowanceColumn,
    { header: 'Amount per Period', field: 'amountCents', type: 'money' },
    { header: 'Pay Period (blank = all)', field: 'periodId', type: 'text' },
    ...allowanceColumns,
  ]),
  categories: tab('categories', 'Categories', [
    { header: 'Name', field: 'name', type: 'text' },
    { header: 'Archived', field: 'archived', type: 'boolean' },
  ]),
  allowances: {
    ...tab(
      'allowances',
      'Allowances',
      [
        { header: 'Name', field: 'name', type: 'text' },
        categoryNameColumn,
        { header: 'Category ID', field: 'categoryId', type: 'text' },
        { header: 'Flexible', field: 'flexible', type: 'boolean' },
        { header: 'Archived', field: 'archived', type: 'boolean' },
        {
          header: 'Per',
          field: 'frequency',
          type: 'choice',
          choices: { paycheck: 'Paycheck', month: 'Month' },
        },
        {
          header: 'Month Paycheck',
          field: 'monthPaycheck',
          type: 'choice',
          choices: { split: 'Split', first: '1st', second: '2nd' },
        },
        {
          header: 'Type',
          field: 'kind',
          type: 'choice',
          choices: { regular: 'Allowance', miniBudget: 'Mini budget' },
        },
        { header: 'Start Date', field: 'startDate', type: 'date' },
        { header: 'End Date', field: 'endDate', type: 'date' },
        { header: 'Other Money', field: 'otherMoneyCents', type: 'money' },
        {
          header: 'Split By',
          field: 'splitMode',
          type: 'choice',
          choices: { dollars: 'Dollars', percent: 'Percent' },
        },
      ],
      [
        { header: 'Spending Target', field: 'spendingTargetCents', type: 'money' },
        { header: 'Other Money Available Date', field: 'otherMoneyAvailableDate', type: 'date' },
        {
          header: 'Other Money Excluded Purchase IDs',
          field: 'otherMoneyExcludedPurchaseIds',
          type: 'json',
        },
        { header: 'Archived On', field: 'archivedOn', type: 'date' },
      ],
    ),
    createIfMissing: true,
  },
  savingsGoals: tab('savingsGoals', 'Savings Goals', [
    { header: 'Name', field: 'name', type: 'text' },
    { header: 'Balance', field: 'balanceCents', type: 'money' },
    { header: 'Target', field: 'targetCents', type: 'money' },
    { header: 'Target Date', field: 'targetDate', type: 'date' },
    { header: 'Regular Amount', field: 'regularAmountCents', type: 'money' },
    {
      header: 'Per',
      field: 'frequency',
      type: 'choice',
      choices: { paycheck: 'Paycheck', month: 'Month' },
    },
    {
      header: 'Month Paycheck',
      field: 'monthPaycheck',
      type: 'choice',
      choices: { split: 'Split', first: '1st', second: '2nd' },
    },
  ]),
  savingsActivity: tab(
    'savingsActivity',
    'Savings Activity',
    [
      { header: 'Goal ID', field: 'goalId', type: 'text' },
      { header: 'Date', field: 'date', type: 'date' },
      { header: 'Amount', field: 'amountCents', type: 'money' },
      { header: 'Pay Period', field: 'periodId', type: 'text' },
      { header: 'Note', field: 'note', type: 'text' },
    ],
    [
      { header: 'Mini Budget Allowance ID', field: 'miniBudgetAllowanceId', type: 'text' },
      { header: 'Mini Budget Purchase ID', field: 'miniBudgetPurchaseId', type: 'text' },
      { header: 'Mini Budget Release ID', field: 'miniBudgetReleaseId', type: 'text' },
      { header: 'Savings Link ID', field: 'savingsLinkId', type: 'text' },
    ],
  ),
  savingsPlans: {
    ...tab(
      'savingsPlans',
      'Savings Plans',
      [
        { header: 'Goal ID', field: 'goalId', type: 'text' },
        { header: 'Pay Period', field: 'periodId', type: 'text' },
        { header: 'Amount', field: 'amountCents', type: 'money' },
        { header: 'Date', field: 'date', type: 'date' },
        { header: 'Note', field: 'note', type: 'text' },
        { header: 'Transferred?', field: 'isTransferred', type: 'boolean' },
        { header: 'Transferred Amount', field: 'transferredCents', type: 'money' },
      ],
      [{ header: 'Transferred Lots', field: 'transferredLots', type: 'json' }],
    ),
    createIfMissing: true,
  },
  miniBudgetGroups: {
    ...tab('miniBudgetGroups', 'Mini Budget Groups', [
      ...allowanceColumns,
      { header: 'Name', field: 'name', type: 'text' },
      { header: 'Order', field: 'sortOrder', type: 'number' },
    ]),
    createIfMissing: true,
  },
  miniBudgetLines: {
    ...tab('miniBudgetLines', 'Mini Budget Lines', [
      ...allowanceColumns,
      { header: 'Group ID', field: 'groupId', type: 'text' },
      { header: 'Name', field: 'name', type: 'text' },
      { header: 'Planned', field: 'plannedCents', type: 'money' },
      { header: 'Order', field: 'sortOrder', type: 'number' },
    ]),
    createIfMissing: true,
  },
  miniBudgetFunding: {
    ...tab(
      'miniBudgetFunding',
      'Mini Budget Funding',
      [
        ...allowanceColumns,
        {
          header: 'From',
          field: 'source',
          type: 'choice',
          choices: { paycheck: 'Paycheck', savings: 'Savings', other: 'Other' },
        },
        { header: 'Pay Period', field: 'periodId', type: 'text' },
        { header: 'Savings Goal ID', field: 'goalId', type: 'text' },
        { header: 'Amount', field: 'amountCents', type: 'money' },
      ],
      [
        {
          header: 'Transfer Status',
          field: 'transferStatus',
          type: 'choice',
          choices: {
            planned: 'Planned',
            transferred: 'Transferred',
            notNeeded: 'No transfer needed',
            untracked: 'Untracked',
          },
        },
        { header: 'Transferred Amount', field: 'transferredCents', type: 'money' },
        {
          header: 'Source Kind',
          field: 'sourceKind',
          type: 'choice',
          choices: {
            paycheckReservation: 'Paycheck reservation',
            manualSavings: 'Manual savings',
            otherMoney: 'Other money',
            linkedOpening: 'Linked opening',
            linkedPlan: 'Linked plan',
            linkedDeposit: 'Linked deposit',
          },
        },
        { header: 'Available Date', field: 'availableDate', type: 'date' },
        { header: 'Source Record ID', field: 'sourceRecordId', type: 'text' },
        { header: 'Savings Link ID', field: 'savingsLinkId', type: 'text' },
        { header: 'Excluded Purchase IDs', field: 'excludedPurchaseIds', type: 'json' },
        {
          header: 'Migration State',
          field: 'migrationState',
          type: 'choice',
          choices: {
            ready: 'Ready',
            needsAvailability: 'Needs availability',
            sourceReview: 'Source review',
          },
        },
      ],
    ),
    createIfMissing: true,
  },
  miniBudgetSavingsLinks: {
    ...tab('miniBudgetSavingsLinks', 'Mini Budget Savings Links', [
      ...allowanceColumns,
      { header: 'Savings Goal ID', field: 'goalId', type: 'text' },
      { header: 'Linked Date', field: 'linkedDate', type: 'date' },
      { header: 'Unlinked Date', field: 'unlinkedDate', type: 'date' },
      { header: 'Preserved Purchase IDs', field: 'preservedPurchaseIds', type: 'json' },
      { header: 'Opening Funding ID', field: 'openingFundingId', type: 'text' },
    ]),
    createIfMissing: true,
  },
  miniBudgetReleases: {
    ...tab('miniBudgetReleases', 'Mini Budget Releases', [
      ...allowanceColumns,
      { header: 'Date', field: 'date', type: 'date' },
      { header: 'Amount', field: 'amountCents', type: 'money' },
      {
        header: 'Destination',
        field: 'destination',
        type: 'choice',
        choices: { paycheck: 'Paycheck', savings: 'Savings' },
      },
      { header: 'Pay Period', field: 'periodId', type: 'text' },
      { header: 'Savings Goal ID', field: 'goalId', type: 'text' },
      { header: 'Sources', field: 'sources', type: 'json' },
    ]),
    createIfMissing: true,
  },
  moneyLocations: tab('moneyLocations', 'Money Locations', [
    { header: 'Nickname', field: 'nickname', type: 'text' },
    { header: 'Balance', field: 'balanceCents', type: 'money' },
    { header: 'Pay Period', field: 'periodId', type: 'text' },
    { header: 'Counts Toward Budget?', field: 'countsTowardBudget', type: 'boolean' },
  ]),
  settings: {
    entity: 'settings',
    title: 'Settings',
    columns: [
      { header: 'Key', field: 'id', type: 'text' },
      { header: 'Value', field: 'value', type: 'text' },
      ...LAST_COLUMNS,
    ],
  },
};

/** The header of a tab's ID column ("ID" on most tabs, "Key" on Settings). */
export function idHeaderOf(entity: EntityName): string {
  return SHEET_TABS[entity].columns.find((column) => column.field === 'id')?.header ?? 'ID';
}

function writeCell(column: SheetColumn, value: unknown): unknown {
  if (value === null || value === undefined) return '';
  switch (column.type) {
    case 'money':
      return Number(value) / 100;
    case 'schedule':
    case 'json':
      return JSON.stringify(value);
    case 'choice':
      return column.choices?.[String(value)] ?? String(value);
    default:
      return value;
  }
}

const TRUE_WORDS = new Set(['true', 'yes', 'y', 'x', '✓', '1']);
const SHEETS_EPOCH = new Date(1899, 11, 30);
const US_DATE_PATTERN = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/;

function readDate(value: unknown): unknown {
  if (typeof value === 'number') return toPlainDate(addDaysToDate(SHEETS_EPOCH, Math.floor(value)));
  const text = String(value).trim();
  if (isPlainDate(text)) return text;
  const match = US_DATE_PATTERN.exec(text);
  if (match) {
    const [, month, day, year] = match;
    return `${year}-${month?.padStart(2, '0')}-${day?.padStart(2, '0')}`;
  }
  return text;
}

function readCell(column: SheetColumn, value: unknown): unknown {
  if (value === '' || value === null || value === undefined) return undefined;
  switch (column.type) {
    case 'money':
      return typeof value === 'number'
        ? Math.round(value * 100)
        : (parseMoneyInput(String(value)) ?? value);
    case 'boolean':
      return typeof value === 'boolean'
        ? value
        : TRUE_WORDS.has(String(value).trim().toLowerCase());
    case 'number':
      return typeof value === 'number' ? value : Number(String(value).replace(/[%,\s]/g, ''));
    case 'date':
      return readDate(value);
    case 'schedule':
      try {
        return JSON.parse(String(value)) as unknown;
      } catch {
        return value;
      }
    case 'json':
      if (typeof value !== 'string') return { invalidJson: true };
      try {
        return JSON.parse(value) as unknown;
      } catch {
        return value;
      }
    case 'choice': {
      const text = String(value).trim().toLowerCase();
      const match = Object.entries(column.choices ?? {}).find(
        ([key, label]) => key.toLowerCase() === text || label.toLowerCase() === text,
      );
      return match ? match[0] : value;
    }
    default:
      return String(value);
  }
}

/** Turns an app row into cells in the sheet's current header order, keeping unknown columns as they were. */
export function rowToCells<Name extends EntityName>(
  entity: Name,
  row: EntityOf<Name>,
  headers: readonly string[],
  context: SheetContext,
  existingCells: readonly unknown[] = [],
): unknown[] {
  const columnsByHeader = new Map(
    SHEET_TABS[entity].columns.map((column) => [column.header, column]),
  );
  const record = row as Record<string, unknown>;
  return headers.map((header, index) => {
    const column = columnsByHeader.get(header);
    if (!column || column.legacy) return existingCells[index] ?? '';
    if (column.computed) return column.computed(record, context);
    return writeCell(column, record[column.field]);
  });
}

export type ReadRowResult<Name extends EntityName> =
  { ok: true; row: EntityOf<Name> } | { ok: false; message: string };

/** Reads one sheet row into a validated app row, or explains in plain words what's wrong. */
export function cellsToRow<Name extends EntityName>(
  entity: Name,
  headers: readonly string[],
  cells: readonly unknown[],
): ReadRowResult<Name> {
  const columnsByHeader = new Map(
    SHEET_TABS[entity].columns.map((column) => [column.header, column]),
  );
  const record: Record<string, unknown> = {};
  const legacyValues: Record<string, unknown> = {};
  headers.forEach((header, index) => {
    const column = columnsByHeader.get(header);
    if (!column || column.computed) return;
    const value = readCell(column, cells[index]);
    if (value === undefined) return;
    if (column.legacy) legacyValues[column.field] = value;
    else record[column.field] = value;
  });
  for (const [field, value] of Object.entries(legacyValues)) record[field] ??= value;
  record.updatedAt ??= UNKNOWN_UPDATE_TIME;
  record.updatedBy ??= '';

  const result = ENTITY_SCHEMAS[entity].safeParse(record);
  if (result.success) return { ok: true, row: result.data as EntityOf<Name> };
  const headerByField = new Map(
    SHEET_TABS[entity].columns
      .filter((column) => !column.legacy)
      .map((column) => [column.field, column.header]),
  );
  const problems = result.error.issues.map((issue) => {
    const field = String(issue.path[0] ?? '');
    return `${headerByField.get(field) ?? field}: ${issue.message}`;
  });
  return { ok: false, message: problems.join('; ') };
}

const currencyFormat = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

/** A field's sheet header and a readable value, e.g. { label: 'Amount', value: '$120.50' }. */
export function describeField(
  entity: EntityName,
  field: string,
  value: unknown,
): { label: string; value: string } {
  const column = SHEET_TABS[entity].columns.find(
    (candidate) => candidate.field === field && !candidate.computed && !candidate.legacy,
  );
  const label = column?.header ?? field;
  if (value === null || value === undefined || value === '') return { label, value: '(blank)' };
  if (column?.type === 'money') return { label, value: currencyFormat.format(Number(value) / 100) };
  if (column?.type === 'boolean') return { label, value: value ? 'Yes' : 'No' };
  if (column?.type === 'choice')
    return { label, value: column.choices?.[String(value)] ?? String(value) };
  if (column?.type === 'schedule') {
    const parsed = ScheduleSchema.safeParse(value);
    return { label, value: parsed.success ? describeSchedule(parsed.data) : JSON.stringify(value) };
  }
  if (column?.type === 'json') return { label, value: JSON.stringify(value) };
  return { label, value: String(value) };
}
