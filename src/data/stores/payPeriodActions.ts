import { applyPayCalendar } from '../../functions/applyPayCalendar';
import { createId } from '../../functions/createId';
import { findPeriodForDate } from '../../functions/findPeriodForDate';
import { generateIncomeEntries } from '../../functions/generateIncomeEntries';
import { generatePayPeriods } from '../../functions/generatePayPeriods';
import { movePaycheckDate } from '../../functions/movePaycheckDate';
import { todayPlainDate, type PlainDate } from '../../functions/plainDate';
import { updateIncomeEntriesForSource } from '../../functions/updateIncomeEntriesForSource';
import type { EntityInput, IncomeEntry, IncomeSource, PayPeriod } from '../schemas';
import { DEFAULT_SETTINGS } from '../sync/createBudgetSpreadsheet';
import {
  useIncomeEntriesStore,
  useIncomeSourcesStore,
  usePayPeriodsStore,
  useSettingsStore,
} from './entityStores';

const visible = <Row extends { deleted: boolean }>(byId: Record<string, Row>) =>
  Object.values(byId).filter((row) => !row.deleted);

function periodLengthDays(): number {
  const value = useSettingsStore.getState().byId.payPeriodDays?.value;
  return Number(value ?? DEFAULT_SETTINGS.payPeriodDays) || 14;
}

const listPeriods = (): PayPeriod[] =>
  visible(usePayPeriodsStore.getState().byId).sort((a, b) =>
    a.startDate.localeCompare(b.startDate),
  );

/**
 * Fills in pay periods about 6 months ahead, then the expected income for them.
 * Runs after the first sync each time the app opens, so a partner's edits arrive first.
 */
export async function fillUpcoming(today: PlainDate = todayPlainDate()): Promise<void> {
  const settings = useSettingsStore.getState().byId;
  const periodsStore = usePayPeriodsStore.getState();
  const newPeriods = generatePayPeriods({
    existing: Object.values(periodsStore.byId),
    anchorPayday: settings.anchorPayday?.value ?? DEFAULT_SETTINGS.anchorPayday,
    lengthDays: periodLengthDays(),
    today,
  });
  for (const period of newPeriods) await periodsStore.save(period);

  const openPeriods = listPeriods().filter((period) => period.endDate >= today);
  const entriesStore = useIncomeEntriesStore.getState();
  const existing = Object.values(entriesStore.byId);
  for (const source of visible(useIncomeSourcesStore.getState().byId)) {
    for (const draft of generateIncomeEntries(source, openPeriods, existing)) {
      await entriesStore.save(draft);
    }
  }
}

/** Puts each income payment in the pay period that contains its date (after paydays change). */
async function placeIncomeInPeriods(): Promise<void> {
  const periods = listPeriods();
  const entriesStore = useIncomeEntriesStore.getState();
  for (const entry of visible(entriesStore.byId)) {
    const period = findPeriodForDate(entry.date, periods);
    if (period && period.id !== entry.periodId)
      await entriesStore.save({ ...entry, periodId: period.id });
  }
}

/** Moves one payday (and that day's paycheck). Returns a message if the date can't be used. */
export async function movePaycheck(periodId: string, newDate: PlainDate): Promise<string | null> {
  const periods = listPeriods();
  const result = movePaycheckDate(periods, periodId, newDate, periodLengthDays());
  if ('error' in result) return result.error;
  const oldStart = periods.find((period) => period.id === periodId)?.startDate;
  const periodsStore = usePayPeriodsStore.getState();
  for (const period of result.changed) {
    const saved = periodsStore.byId[period.id];
    if (saved) await periodsStore.save({ ...saved, ...period });
  }
  const entriesStore = useIncomeEntriesStore.getState();
  for (const entry of visible(entriesStore.byId)) {
    if (entry.source === 'paycheck' && entry.date === oldStart) {
      await entriesStore.save({ ...entry, date: newDate });
    }
  }
  await placeIncomeInPeriods();
  return null;
}

/** Saves a recurring income source and updates its future expected payments to match. */
export async function saveIncomeSource(
  source: EntityInput<'incomeSources'>,
  today: PlainDate = todayPlainDate(),
): Promise<void> {
  const sourcesStore = useIncomeSourcesStore.getState();
  const previous = sourcesStore.byId[source.id];
  const saved = await sourcesStore.save(source);
  await syncEntriesWithSource(previous, saved, today);
  await fillUpcoming(today);
}

/** Removes an income source and its future payments; money already received stays. */
export async function removeIncomeSource(
  id: string,
  today: PlainDate = todayPlainDate(),
): Promise<void> {
  const sourcesStore = useIncomeSourcesStore.getState();
  const previous = sourcesStore.byId[id];
  if (!previous) return;
  await sourcesStore.remove(id);
  await syncEntriesWithSource(previous, { ...previous, deleted: true }, today);
}

async function syncEntriesWithSource(
  previous: IncomeSource | undefined,
  next: IncomeSource,
  today: PlainDate,
): Promise<void> {
  const entriesStore = useIncomeEntriesStore.getState();
  const changes = updateIncomeEntriesForSource(
    previous,
    next,
    listPeriods(),
    Object.values(entriesStore.byId),
    today,
  );
  for (const entry of changes.save) await entriesStore.save(entry);
  for (const id of changes.remove) await entriesStore.remove(id);
}

export interface IncomePaymentChanges {
  date: PlainDate;
  amountCents: number;
  isReceived: boolean;
}

/**
 * Edits one income payment only. Moving the paycheck that starts a pay period moves the payday too.
 * Returns a message if the date can't be used.
 */
export async function editIncomePayment(
  entryId: string,
  changes: IncomePaymentChanges,
): Promise<string | null> {
  const entry = useIncomeEntriesStore.getState().byId[entryId];
  if (!entry) return 'This payment was removed.';
  const startsPeriod = listPeriods().find(
    (period) => period.id === entry.periodId && period.startDate === entry.date,
  );
  if (entry.source === 'paycheck' && startsPeriod && changes.date !== entry.date) {
    const error = await movePaycheck(startsPeriod.id, changes.date);
    if (error) return error;
  }
  const latest = useIncomeEntriesStore.getState().byId[entryId] ?? entry;
  const period = findPeriodForDate(changes.date, listPeriods());
  if (!period) return 'That date isn’t in any pay period yet.';
  await useIncomeEntriesStore.getState().save({
    ...latest,
    date: changes.date,
    periodId: period.id,
    isReceived: changes.isReceived,
    expectedCents: changes.isReceived ? latest.expectedCents : changes.amountCents,
    actualCents: changes.isReceived ? changes.amountCents : null,
  });
  return null;
}

export interface OneOffIncome {
  name: string;
  source: IncomeEntry['source'];
  date: PlainDate;
  amountCents: number;
  notes: string;
}

/** Adds money that came in once (Venmo, bakery sale…) to the pay period containing its date. */
export async function addOneOffIncome(income: OneOffIncome): Promise<string | null> {
  const period = findPeriodForDate(income.date, listPeriods());
  if (!period) return 'That date isn’t in any pay period yet.';
  await useIncomeEntriesStore.getState().save({
    id: createId(),
    sourceId: null,
    source: income.source,
    name: income.name,
    date: income.date,
    periodId: period.id,
    expectedCents: income.amountCents,
    actualCents: income.amountCents,
    isReceived: true,
    notes: income.notes,
  });
  return null;
}

/** Replaces future paydays with a pasted pay calendar, then re-files income and fills in paychecks. */
export async function applyPayCalendarDates(
  dates: readonly PlainDate[],
  today: PlainDate = todayPlainDate(),
): Promise<void> {
  const changes = applyPayCalendar(listPeriods(), dates, today, periodLengthDays());
  const periodsStore = usePayPeriodsStore.getState();
  for (const period of changes.remove) await periodsStore.remove(period.id);
  for (const period of changes.save) {
    const saved = periodsStore.byId[period.id];
    await periodsStore.save(saved ? { ...saved, ...period } : period);
  }
  const paydays = new Set(listPeriods().map((period) => period.startDate));
  const entriesStore = useIncomeEntriesStore.getState();
  for (const entry of visible(entriesStore.byId)) {
    const isOldPaycheck = entry.source === 'paycheck' && entry.sourceId && !entry.isReceived;
    if (isOldPaycheck && entry.date > today && !paydays.has(entry.date)) {
      await entriesStore.remove(entry.id);
    }
  }
  await placeIncomeInPeriods();
  await fillUpcoming(today);
}
