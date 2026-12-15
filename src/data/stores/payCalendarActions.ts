import { applyPayCalendar, type PayCalendarChanges } from '../../functions/applyPayCalendar';
import {
  generateIncomeEntries,
  type IncomeEntryDraft,
} from '../../functions/generateIncomeEntries';
import {
  generateOccurrences,
  toScheduledItem,
  type OccurrenceDraft,
} from '../../functions/generateOccurrences';
import { todayPlainDate, type PlainDate } from '../../functions/plainDate';
import {
  ENTITY_NAMES,
  ENTITY_SCHEMAS,
  type BillOccurrence,
  type EntityName,
  type EntityOf,
  type IncomeEntry,
  type PayPeriod,
} from '../schemas';
import { getDatabase, type BudgetDatabase } from '../storage/database';
import { removeEntity, saveEntity } from '../storage/saveEntity';
import { DEFAULT_SETTINGS } from '../sync/createBudgetSpreadsheet';
import { useSyncStatusStore } from '../sync/syncStatusStore';
import { useBillOccurrencesStore, useIncomeEntriesStore, usePayPeriodsStore } from './entityStores';

type CalendarData = { [Name in EntityName]: EntityOf<Name>[] };

export interface PayCalendarPreview extends PayCalendarChanges {
  year: number;
  dates: PlainDate[];
  today: PlainDate;
  revision: string;
  income: IncomeEntryDraft[];
  bills: OccurrenceDraft[];
}

interface CalendarOptions {
  database?: BudgetDatabase;
}

async function readCalendarData(database: BudgetDatabase): Promise<CalendarData> {
  const entries = await Promise.all(
    ENTITY_NAMES.map(async (name) => {
      const rows = await database.entityTable(name).toArray();
      const parsed = rows.map((row) => {
        const result = ENTITY_SCHEMAS[name].safeParse(row);
        if (!result.success)
          throw new Error('Some saved budget data needs attention before importing a calendar.');
        return result.data;
      });
      return [name, parsed] as const;
    }),
  );
  return Object.fromEntries(entries) as CalendarData;
}

function buildPreview(
  data: CalendarData,
  dates: readonly PlainDate[],
  year: number,
  today: PlainDate,
): PayCalendarPreview {
  const lengthDays = Number(
    data.settings.find((setting) => setting.id === 'payPeriodDays' && !setting.deleted)?.value ??
      DEFAULT_SETTINGS.payPeriodDays,
  );
  const periods = data.payPeriods.filter((period) => !period.deleted);
  const changes = applyPayCalendar(periods, dates, today, year, lengthDays);
  const problems = [...changes.problems];
  const changedIds = new Set([...changes.save, ...changes.remove].map((period) => period.id));

  for (const period of data.payPeriods.filter((row) => changedIds.has(row.id))) {
    const hasEntries = ENTITY_NAMES.some((name) =>
      data[name].some((row) => !row.deleted && 'periodId' in row && row.periodId === period.id),
    );
    if (period.deleted) {
      problems.push(
        `The payday ${period.startDate} was previously removed. Restore it separately.`,
      );
    } else if (
      hasEntries ||
      period.status !== 'open' ||
      period.leftoverChoice !== null ||
      period.leftoverAmountCents !== null ||
      period.carryoverCents !== null ||
      period.balanceCorrectionCents !== null
    ) {
      problems.push(
        `The paycheck starting ${period.startDate} has an existing budget. Its dates and entries will not be changed. Edit it separately before importing different dates.`,
      );
    }
  }

  const nextPeriods = [
    ...periods.filter((period) => !changedIds.has(period.id)),
    ...changes.save,
  ].sort((a, b) => a.startDate.localeCompare(b.startDate));
  const hasMonthlyBudgets =
    data.allowances.some((row) => !row.deleted && !row.archived && row.frequency === 'month') ||
    data.savingsGoals.some(
      (row) => !row.deleted && row.frequency === 'month' && row.regularAmountCents > 0,
    );
  if (hasMonthlyBudgets) {
    const months = new Set(periods.map((period) => period.startDate.slice(0, 7)));
    for (const month of months) {
      const monthIds = (rows: typeof nextPeriods) =>
        rows
          .filter((period) => period.startDate.startsWith(month))
          .map((period) => period.id)
          .sort()
          .join(',');
      if (monthIds(periods) !== monthIds(nextPeriods))
        problems.push(
          `Changing paychecks in ${month} would change an existing monthly budget. Adjust that budget separately; this import will not change it.`,
        );
    }
  }

  const changedPeriods = changes.save.filter((period) => period.startDate > today);
  const income = data.incomeSources.flatMap((source) =>
    generateIncomeEntries(source, changedPeriods, data.incomeEntries),
  );
  const bills = [...data.bills, ...data.debts].flatMap((item) =>
    generateOccurrences(toScheduledItem(item), changedPeriods, data.billOccurrences),
  );
  return {
    ...changes,
    year,
    dates: [...dates],
    today,
    revision: JSON.stringify(data),
    problems,
    income: problems.length > 0 ? [] : income,
    bills: problems.length > 0 ? [] : bills,
  };
}

function requireIdleSync() {
  if (useSyncStatusStore.getState().isSyncing)
    throw new Error(
      'Your budget is syncing. Wait for it to finish, then review the calendar again.',
    );
}

/** Reads local data only. No rows or outbox entries are changed by reviewing a calendar. */
export async function previewPayCalendarDates(
  dates: readonly PlainDate[],
  year: number,
  today: PlainDate = todayPlainDate(),
  { database = getDatabase() }: CalendarOptions = {},
): Promise<PayCalendarPreview> {
  requireIdleSync();
  return database.transaction(
    'r',
    ENTITY_NAMES.map((name) => database.table(name)),
    async () => buildPreview(await readCalendarData(database), dates, year, today),
  );
}

/** Revalidates the preview, then commits the approved local rows and outbox together. */
export async function applyPayCalendarDates(
  preview: PayCalendarPreview,
  today: PlainDate = todayPlainDate(),
  { database = getDatabase() }: CalendarOptions = {},
): Promise<void> {
  requireIdleSync();
  const savedPeriods: PayPeriod[] = [];
  const savedIncome: IncomeEntry[] = [];
  const savedBills: BillOccurrence[] = [];
  await database.transaction(
    'rw',
    [...ENTITY_NAMES.map((name) => database.table(name)), database.outbox],
    async () => {
      const latest = buildPreview(
        await readCalendarData(database),
        preview.dates,
        preview.year,
        today,
      );
      if (preview.today !== today || latest.revision !== preview.revision)
        throw new Error(
          'Your budget changed after the preview. Review the calendar again. Nothing has changed.',
        );
      if (latest.problems.length > 0) throw new Error(latest.problems.join(' '));
      for (const period of latest.remove) {
        const removed = await removeEntity('payPeriods', period.id, { database });
        if (removed) savedPeriods.push(removed);
      }
      for (const period of latest.save)
        savedPeriods.push(await saveEntity('payPeriods', period, { database }));
      for (const entry of latest.income)
        savedIncome.push(await saveEntity('incomeEntries', entry, { database }));
      for (const bill of latest.bills)
        savedBills.push(await saveEntity('billOccurrences', bill, { database }));
    },
  );
  usePayPeriodsStore.setState((state) => ({
    byId: { ...state.byId, ...Object.fromEntries(savedPeriods.map((row) => [row.id, row])) },
  }));
  useIncomeEntriesStore.setState((state) => ({
    byId: { ...state.byId, ...Object.fromEntries(savedIncome.map((row) => [row.id, row])) },
  }));
  useBillOccurrencesStore.setState((state) => ({
    byId: { ...state.byId, ...Object.fromEntries(savedBills.map((row) => [row.id, row])) },
  }));
}
