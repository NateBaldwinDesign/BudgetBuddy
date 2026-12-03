import { findPeriodForDate } from '../../functions/findPeriodForDate';
import type { PeriodDates } from '../../functions/generatePayPeriods';
import {
  generateOccurrences,
  toScheduledItem,
  type OccurrenceDraft,
} from '../../functions/generateOccurrences';
import { todayPlainDate, type PlainDate } from '../../functions/plainDate';
import { regenerateFutureOccurrences } from '../../functions/regenerateFutureOccurrences';
import type { Bill, EntityInput } from '../schemas';
import { useBillOccurrencesStore, useBillsStore } from './entityStores';
import { listPeriods, listVisible } from './listPeriods';

const toOccurrence = (draft: OccurrenceDraft): EntityInput<'billOccurrences'> => ({
  ...draft,
  actualAmountCents: null,
  isPaid: false,
  paidDate: null,
  paidBy: null,
  locked: false,
  notes: '',
});

/** Adds bills for upcoming pay periods that don't have them yet. */
export async function fillBillOccurrences(periods: readonly PeriodDates[]): Promise<void> {
  const store = useBillOccurrencesStore.getState();
  const existing = Object.values(store.byId);
  for (const bill of listVisible(useBillsStore.getState().byId)) {
    for (const draft of generateOccurrences(toScheduledItem(bill), periods, existing)) {
      await store.save(toOccurrence(draft));
    }
  }
}

/** After paydays change, files each bill under the pay period containing its due date. */
export async function placeOccurrencesInPeriods(): Promise<void> {
  const periods = listPeriods();
  const periodIds = new Set(periods.map((period) => period.id));
  const store = useBillOccurrencesStore.getState();
  for (const occurrence of listVisible(store.byId)) {
    // Locked bills stay in the paycheck chosen for them, unless that paycheck is gone.
    if (occurrence.locked && periodIds.has(occurrence.periodId)) continue;
    const period = findPeriodForDate(occurrence.dueDate, periods);
    if (period && period.id !== occurrence.periodId)
      await store.save({ ...occurrence, periodId: period.id });
  }
}

export interface SaveBillOptions {
  /** When editing, whether future unpaid bills follow the changes. Paid ones never change. */
  updateFuture: boolean;
}

/** Saves a bill and fills in its upcoming due dates. */
export async function saveBill(
  bill: EntityInput<'bills'>,
  { updateFuture }: SaveBillOptions = { updateFuture: true },
  today: PlainDate = todayPlainDate(),
): Promise<Bill> {
  const billsStore = useBillsStore.getState();
  const previous = billsStore.byId[bill.id];
  const saved = await billsStore.save(bill);
  if (previous && updateFuture) await syncOccurrences(previous, saved, today);
  await fillBillOccurrences(listPeriods().filter((period) => period.endDate >= today));
  return saved;
}

/** Removes a bill and its future unpaid due dates; paid ones stay in history. */
export async function removeBill(id: string, today: PlainDate = todayPlainDate()): Promise<void> {
  const billsStore = useBillsStore.getState();
  const previous = billsStore.byId[id];
  if (!previous) return;
  await billsStore.remove(id);
  await syncOccurrences(previous, { ...previous, deleted: true }, today);
}

async function syncOccurrences(previous: Bill, next: Bill, today: PlainDate): Promise<void> {
  const store = useBillOccurrencesStore.getState();
  const changes = regenerateFutureOccurrences(
    toScheduledItem(previous),
    toScheduledItem(next),
    listPeriods(),
    Object.values(store.byId),
    today,
  );
  for (const id of changes.remove) await store.remove(id);
  for (const occurrence of changes.save) await store.save(occurrence);
  for (const draft of changes.add) await store.save(toOccurrence(draft));
}

/** Whether editing this bill would change any future unpaid due dates (so we should ask). */
export function hasFutureUnpaidOccurrences(billId: string, today: PlainDate = todayPlainDate()) {
  return listVisible(useBillOccurrencesStore.getState().byId).some(
    (occurrence) =>
      occurrence.itemId === billId && !occurrence.isPaid && occurrence.dueDate >= today,
  );
}
