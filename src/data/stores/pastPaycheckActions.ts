import { createId } from '../../functions/createId';
import { followsPaydays, generateIncomeEntries } from '../../functions/generateIncomeEntries';
import type { PeriodDates } from '../../functions/generatePayPeriods';
import { listPastPeriodDates } from '../../functions/listPastPeriodDates';
import { PAID_BY_UNDONE } from '../../functions/listAutoPayDue';
import type { LegacyPeriod } from '../../functions/parseLegacyPeriodCsv';
import { todayPlainDate, type PlainDate } from '../../functions/plainDate';
import type { BillOccurrence, IncomeSource } from '../schemas';
import { DEFAULT_SETTINGS } from '../sync/createBudgetSpreadsheet';
import {
  useBillOccurrencesStore,
  useBillsStore,
  useCategoriesStore,
  useIncomeEntriesStore,
  useIncomeSourcesStore,
  useMoneyLocationsStore,
  usePayPeriodsStore,
  useSettingsStore,
} from './entityStores';
import { listPeriods, listVisible } from './listPeriods';
import { ensureAllowanceForCategory, saveSpendingLimit } from './spendingActions';

/** One old pay-period tab and the past paycheck it belongs to. */
export interface PastPaycheckChoice {
  period: PeriodDates;
  tab: LegacyPeriod;
}

export interface PastPaycheckSummary {
  paychecks: number;
  bills: number;
  planned: number;
}

const HISTORY_PREFIX = 'hist-';

/** Ids of everything brought in from old tabs start with "hist-", so they're easy to tell apart. */
export const isHistoryId = (id: string) => id.startsWith(HISTORY_PREFIX);

const normalize = (text: string) => text.trim().replace(/\s+/g, ' ').toLowerCase();
const slug = (text: string) =>
  normalize(text)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'item';

function periodLengthDays(): number {
  const value = useSettingsStore.getState().byId.payPeriodDays?.value;
  return Number(value ?? DEFAULT_SETTINGS.payPeriodDays) || 14;
}

/**
 * Past paychecks an old tab can go into, newest first: the ones already here that have ended,
 * then `extra` more before the earliest one.
 */
export function listPastPaycheckChoices(
  extra: number,
  today: PlainDate = todayPlainDate(),
): PeriodDates[] {
  const periods = listPeriods();
  const ended = periods.filter((period) => period.endDate < today).reverse();
  const earliest = periods[0]?.startDate ?? today;
  return [...ended, ...listPastPeriodDates(earliest, periodLengthDays(), extra)].map(
    ({ id, startDate, endDate }) => ({ id, startDate, endDate }),
  );
}

/** Adds the chosen past paychecks and any missing between them and the earliest one. */
async function addPastPeriods(chosen: readonly PeriodDates[]): Promise<void> {
  const periodsStore = usePayPeriodsStore.getState();
  const oldest = chosen.reduce<PlainDate | null>(
    (min, period) => (!min || period.startDate < min ? period.startDate : min),
    null,
  );
  const earliest = listPeriods()[0]?.startDate;
  if (!oldest || !earliest || oldest >= earliest) return;
  const length = periodLengthDays();
  for (const period of listPastPeriodDates(earliest, length, 520)) {
    if (period.startDate < oldest) break;
    const saved = periodsStore.byId[period.id];
    if (!saved || saved.deleted) await periodsStore.save({ ...saved, ...period, deleted: false });
  }
}

/** Expected income from setup for past paychecks without any, marked as already received. */
async function addPastIncome(fromDate: PlainDate, today: PlainDate): Promise<void> {
  const periods = listPeriods().filter(
    (period) => period.startDate >= fromDate && period.endDate < today,
  );
  const entriesStore = useIncomeEntriesStore.getState();
  for (const source of listVisible(useIncomeSourcesStore.getState().byId)) {
    const backdated: IncomeSource =
      followsPaydays(source) && source.schedule.kind === 'interval'
        ? { ...source, schedule: { ...source.schedule, startDate: fromDate } }
        : source;
    const existing = Object.values(useIncomeEntriesStore.getState().byId);
    for (const draft of generateIncomeEntries(backdated, periods, existing)) {
      await entriesStore.save({
        ...draft,
        actualCents: draft.expectedCents,
        isReceived: true,
        notes: '',
      });
    }
  }
}

/** Matches category names to existing ones (ignoring case), creating any that are missing. */
async function resolveCategories(names: Iterable<string>): Promise<(name: string) => string> {
  const store = useCategoriesStore.getState();
  const idsByName = new Map(
    listVisible(store.byId).map((category) => [normalize(category.name), category.id]),
  );
  for (const name of names) {
    if (idsByName.has(normalize(name))) continue;
    const saved = await store.save({ id: createId(), name: name.trim(), archived: false });
    idsByName.set(normalize(name), saved.id);
  }
  return (name) => idsByName.get(normalize(name)) ?? '';
}

interface PastRow {
  name: string;
  categoryName: string;
  amountCents: number;
  isPaid: boolean;
  dueDate: PlainDate;
  autoPay: boolean;
  type: 'bill' | 'plannedExpense';
}

/**
 * A hidden, inactive item for each name the old tabs used, so past rows remember auto-pay and
 * planned vs bill without touching (or being changed by) what's set up now.
 */
async function ensureHistoryItem(row: PastRow, categoryId: string): Promise<string> {
  const kind = row.type === 'bill' ? 'bill' : 'planned';
  const id = `${HISTORY_PREFIX}item-${slug(row.name)}-${row.autoPay ? 'auto' : 'manual'}-${kind}`;
  const store = useBillsStore.getState();
  const existing = store.byId[id];
  if (existing && !existing.deleted) return id;
  await store.save({
    id,
    name: row.name,
    type: row.type,
    categoryId,
    amountKind: 'fixed',
    amountCents: row.amountCents,
    autoPay: row.autoPay,
    graceDays: 0,
    schedule: { kind: 'once', date: row.dueDate },
    endDate: null,
    notes: 'From an old pay-period tab',
    active: false,
  });
  return id;
}

/** Removes rows from an earlier import of this paycheck that the new tab no longer has. */
async function removeLeftovers(
  store: {
    getState: () => {
      byId: Record<string, { id: string; deleted: boolean }>;
      remove: (id: string) => Promise<void>;
    };
  },
  prefix: string,
  keep: ReadonlySet<string>,
): Promise<void> {
  const state = store.getState();
  for (const row of Object.values(state.byId)) {
    if (row.id.startsWith(prefix) && !row.deleted && !keep.has(row.id)) await state.remove(row.id);
  }
}

async function importOnePaycheck({ period, tab }: PastPaycheckChoice): Promise<void> {
  const rows: PastRow[] = [
    ...tab.bills.map((bill) => ({
      name: bill.company,
      categoryName: bill.categoryName,
      amountCents: bill.amountCents,
      isPaid: bill.isPaid,
      dueDate: bill.date,
      autoPay: bill.autoPay,
      type: 'bill' as const,
    })),
    ...tab.planned.map((item) => ({
      ...item,
      dueDate: period.startDate,
      autoPay: false,
      type: 'plannedExpense' as const,
    })),
  ];
  const categoryId = await resolveCategories(
    new Set([...rows, ...tab.limits].map((row) => row.categoryName)),
  );

  const occurrencesStore = useBillOccurrencesStore.getState();
  const occurrencePrefix = `${HISTORY_PREFIX}${period.id}-`;
  const occurrenceIds = new Set<string>();
  for (const [index, row] of rows.entries()) {
    const id = `${occurrencePrefix}${index + 1}`;
    occurrenceIds.add(id);
    const itemId = await ensureHistoryItem(row, categoryId(row.categoryName));
    const occurrence: Omit<BillOccurrence, 'updatedAt' | 'updatedBy' | 'deleted'> = {
      id,
      itemId,
      itemKind: 'bill',
      name: row.name,
      categoryId: categoryId(row.categoryName),
      dueDate: row.dueDate,
      originalDueDate: row.dueDate,
      periodId: period.id,
      plannedAmountCents: row.amountCents,
      actualAmountCents: row.isPaid ? row.amountCents : null,
      isPaid: row.isPaid,
      paidDate: row.isPaid ? row.dueDate : null,
      // Unpaid rows stay unpaid: auto-pay won't mark them paid later.
      paidBy: row.isPaid ? null : PAID_BY_UNDONE,
      locked: true,
      plannedPayoff: false,
      notes: '',
    };
    await occurrencesStore.save(occurrence);
  }
  await removeLeftovers(useBillOccurrencesStore, occurrencePrefix, occurrenceIds);

  for (const limit of tab.limits) {
    const allowanceId = await ensureAllowanceForCategory(categoryId(limit.categoryName));
    await saveSpendingLimit(allowanceId, period.id, limit.amountCents);
  }

  const locationsStore = useMoneyLocationsStore.getState();
  const locationPrefix = `${HISTORY_PREFIX}${period.id}-loc-`;
  const locationIds = new Set<string>();
  for (const [index, location] of tab.locations.entries()) {
    const id = `${locationPrefix}${index + 1}`;
    locationIds.add(id);
    await locationsStore.save({ id, ...location, periodId: period.id });
  }
  await removeLeftovers(useMoneyLocationsStore, locationPrefix, locationIds);
}

/**
 * Brings old pay-period tabs in as past paychecks: bills with their paid status, planned items,
 * everyday spending, and that paycheck's balances. Running it again updates rather than duplicates.
 */
export async function importPastPaychecks(
  choices: readonly PastPaycheckChoice[],
  today: PlainDate = todayPlainDate(),
): Promise<PastPaycheckSummary> {
  await addPastPeriods(choices.map((choice) => choice.period));
  for (const choice of choices) await importOnePaycheck(choice);
  const oldest = listPeriods()[0]?.startDate;
  if (oldest) await addPastIncome(oldest, today);
  return {
    paychecks: choices.length,
    bills: choices.reduce((sum, choice) => sum + choice.tab.bills.length, 0),
    planned: choices.reduce((sum, choice) => sum + choice.tab.planned.length, 0),
  };
}
