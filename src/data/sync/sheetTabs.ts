import { addDays as addDaysToDate } from 'date-fns';
import { describeSchedule } from '../../functions/describeSchedule';
import { parseMoneyInput } from '../../functions/parseMoneyInput';
import { isPlainDate, toPlainDate } from '../../functions/plainDate';
import { ENTITY_SCHEMAS, ScheduleSchema, type EntityName, type EntityOf } from '../schemas';

type ColumnType = 'text' | 'money' | 'date' | 'boolean' | 'number' | 'schedule' | 'choice';

export interface SheetColumn {
  header: string;
  /** Entity field. Read-only "helper" columns (readable names) use a computed value instead. */
  field: string;
  type: ColumnType;
  choices?: Record<string, string>;
  /** Written by the app for readability; ignored when reading. */
  computed?: (row: Record<string, unknown>, context: SheetContext) => string;
}

export interface SheetContext {
  categoryNameById: Record<string, string>;
}

export interface TabDefinition {
  entity: EntityName;
  title: string;
  columns: SheetColumn[];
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
];

function tab(entity: EntityName, title: string, columns: SheetColumn[]): TabDefinition {
  return { entity, title, columns: [FIRST_COLUMN, ...columns, ...LAST_COLUMNS] };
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
  purchases: tab('purchases', 'Purchases', [
    { header: 'Date', field: 'date', type: 'date' },
    { header: 'Amount', field: 'amountCents', type: 'money' },
    categoryNameColumn,
    { header: 'Category ID', field: 'categoryId', type: 'text' },
    { header: 'Pay Period', field: 'periodId', type: 'text' },
    { header: 'Note', field: 'note', type: 'text' },
    { header: 'Entered By', field: 'enteredBy', type: 'text' },
  ]),
  spendingLimits: tab('spendingLimits', 'Spending Limits', [
    categoryNameColumn,
    { header: 'Category ID', field: 'categoryId', type: 'text' },
    { header: 'Amount per Period', field: 'amountCents', type: 'money' },
    { header: 'Pay Period (blank = all)', field: 'periodId', type: 'text' },
  ]),
  categories: tab('categories', 'Categories', [
    { header: 'Name', field: 'name', type: 'text' },
    { header: 'Archived', field: 'archived', type: 'boolean' },
    { header: 'Flexible', field: 'flexible', type: 'boolean' },
  ]),
  savingsGoals: tab('savingsGoals', 'Savings Goals', [
    { header: 'Name', field: 'name', type: 'text' },
    { header: 'Balance', field: 'balanceCents', type: 'money' },
    { header: 'Target', field: 'targetCents', type: 'money' },
    { header: 'Target Date', field: 'targetDate', type: 'date' },
  ]),
  savingsActivity: tab('savingsActivity', 'Savings Activity', [
    { header: 'Goal ID', field: 'goalId', type: 'text' },
    { header: 'Date', field: 'date', type: 'date' },
    { header: 'Amount', field: 'amountCents', type: 'money' },
    { header: 'Pay Period', field: 'periodId', type: 'text' },
    { header: 'Note', field: 'note', type: 'text' },
  ]),
  moneyLocations: tab('moneyLocations', 'Money Locations', [
    { header: 'Nickname', field: 'nickname', type: 'text' },
    { header: 'Balance', field: 'balanceCents', type: 'money' },
    { header: 'Pay Period', field: 'periodId', type: 'text' },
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

function writeCell(column: SheetColumn, value: unknown): unknown {
  if (value === null || value === undefined) return '';
  switch (column.type) {
    case 'money':
      return Number(value) / 100;
    case 'schedule':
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
    if (!column) return existingCells[index] ?? '';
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
  headers.forEach((header, index) => {
    const column = columnsByHeader.get(header);
    if (!column || column.computed) return;
    const value = readCell(column, cells[index]);
    if (value !== undefined) record[column.field] = value;
  });
  record.updatedAt ??= UNKNOWN_UPDATE_TIME;
  record.updatedBy ??= '';

  const result = ENTITY_SCHEMAS[entity].safeParse(record);
  if (result.success) return { ok: true, row: result.data as EntityOf<Name> };
  const headerByField = new Map(
    SHEET_TABS[entity].columns.map((column) => [column.field, column.header]),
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
    (candidate) => candidate.field === field && !candidate.computed,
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
  return { label, value: String(value) };
}
