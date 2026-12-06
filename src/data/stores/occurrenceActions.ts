import { findPeriodForDate } from '../../functions/findPeriodForDate';
import { listAutoPayDue, PAID_BY_AUTO, PAID_BY_UNDONE } from '../../functions/listAutoPayDue';
import { todayPlainDate, type PlainDate } from '../../functions/plainDate';
import type { BillOccurrence } from '../schemas';
import { getCurrentUserEmail } from '../storage/currentUser';
import { updateDebtBalance } from './debtActions';
import { useBillOccurrencesStore, useBillsStore, useDebtsStore } from './entityStores';
import { listPeriods, listVisible } from './listPeriods';

const findOccurrence = (id: string) => useBillOccurrencesStore.getState().byId[id];

/** Saves a change to one occurrence, keeping a debt's balance in step with its payments. */
async function saveOccurrence(next: BillOccurrence): Promise<BillOccurrence> {
  const before = findOccurrence(next.id);
  const saved = await useBillOccurrencesStore.getState().save(next);
  await updateDebtBalance(before, saved);
  return saved;
}

export interface PaymentDetails {
  /** Leave out to keep the amount already recorded. */
  actualAmountCents?: number | null;
  /** Defaults to today. */
  paidDate?: PlainDate;
}

/** Marks one bill paid by the signed-in person. */
export async function markOccurrencePaid(
  id: string,
  { actualAmountCents, paidDate }: PaymentDetails = {},
  today: PlainDate = todayPlainDate(),
): Promise<void> {
  const occurrence = findOccurrence(id);
  if (!occurrence) return;
  await saveOccurrence({
    ...occurrence,
    isPaid: true,
    paidDate: paidDate ?? today,
    paidBy: getCurrentUserEmail(),
    actualAmountCents:
      actualAmountCents === undefined ? occurrence.actualAmountCents : actualAmountCents,
  });
}

/** Un-marks a paid bill. Auto-pay won't mark it paid again. */
export async function markOccurrenceUnpaid(id: string): Promise<void> {
  const occurrence = findOccurrence(id);
  if (!occurrence) return;
  await saveOccurrence({ ...occurrence, isPaid: false, paidDate: null, paidBy: PAID_BY_UNDONE });
}

/**
 * Moves one bill to a new due date (and the pay period holding it). Only this bill
 * changes; the schedule stays the same. Returns a problem message, or null.
 */
export async function moveOccurrence(id: string, newDate: PlainDate): Promise<string | null> {
  const occurrence = findOccurrence(id);
  if (!occurrence) return 'That bill no longer exists.';
  const moved = placeOnDate(occurrence, newDate);
  if (typeof moved === 'string') return moved;
  await useBillOccurrencesStore.getState().save(moved);
  return null;
}

/**
 * Moves one bill to another paycheck without changing its due date, and locks it there
 * so balancing leaves it alone. Returns a problem message, or null.
 */
export async function moveOccurrenceToPeriod(id: string, periodId: string): Promise<string | null> {
  const occurrence = findOccurrence(id);
  if (!occurrence) return 'That bill no longer exists.';
  if (occurrence.isPaid) return 'This bill is already paid. Unmark it first to move it.';
  if (!listPeriods().some((period) => period.id === periodId))
    return 'That paycheck no longer exists.';
  if (occurrence.periodId === periodId) return null;
  await useBillOccurrencesStore
    .getState()
    .save({ ...occurrence, periodId, locked: true, plannedPayoff: false });
  return null;
}

/**
 * For a bill we already paid from an earlier paycheck but forgot to log: moves it to that
 * paycheck, locks it there, and marks it paid. Returns a problem message, or null.
 */
export async function markPaidByPeriod(id: string, periodId: string): Promise<string | null> {
  const occurrence = findOccurrence(id);
  if (!occurrence) return 'That bill no longer exists.';
  const period = listPeriods().find((item) => item.id === periodId);
  if (!period) return 'That paycheck no longer exists.';
  const keepsDate =
    occurrence.isPaid && occurrence.paidDate !== null && occurrence.paidDate <= period.endDate;
  await saveOccurrence({
    ...occurrence,
    periodId,
    locked: true,
    isPaid: true,
    paidDate: keepsDate ? occurrence.paidDate : period.endDate,
    paidBy: occurrence.isPaid ? occurrence.paidBy : getCurrentUserEmail(),
  });
  return null;
}

function placeOnDate(occurrence: BillOccurrence, newDate: PlainDate): BillOccurrence | string {
  if (newDate === occurrence.dueDate) return occurrence;
  const period = findPeriodForDate(newDate, listPeriods());
  if (!period) return 'Pick a date inside one of your pay periods.';
  return { ...occurrence, dueDate: newDate, periodId: period.id, locked: true };
}

export interface OccurrenceDetails {
  isPaid: boolean;
  actualAmountCents: number | null;
  paidDate: PlainDate | null;
  dueDate: PlainDate;
  notes: string;
  /** Paying it off from other money, so it's left out of this paycheck's money out. */
  plannedPayoff: boolean;
}

/** Saves everything from the bill details sheet at once. Returns a problem message, or null. */
export async function saveOccurrenceDetails(
  id: string,
  details: OccurrenceDetails,
  today: PlainDate = todayPlainDate(),
): Promise<string | null> {
  const occurrence = findOccurrence(id);
  if (!occurrence) return 'That bill no longer exists.';
  const placed = placeOnDate(occurrence, details.dueDate);
  if (typeof placed === 'string') return placed;
  const paidBy = details.isPaid
    ? occurrence.isPaid
      ? occurrence.paidBy
      : getCurrentUserEmail()
    : occurrence.isPaid
      ? PAID_BY_UNDONE
      : occurrence.paidBy;
  await saveOccurrence({
    ...placed,
    isPaid: details.isPaid,
    actualAmountCents: details.actualAmountCents,
    paidDate: details.isPaid ? (details.paidDate ?? today) : null,
    paidBy,
    notes: details.notes,
    // A payoff plan is for one paycheck only, so it ends if the bill changes paycheck.
    plannedPayoff: placed.periodId === occurrence.periodId && details.plannedPayoff,
  });
  return null;
}

/** IDs of bills and debts set to auto-pay. */
export function listAutoPayItemIds(): Set<string> {
  const ids = new Set<string>();
  for (const bill of listVisible(useBillsStore.getState().byId)) if (bill.autoPay) ids.add(bill.id);
  for (const debt of listVisible(useDebtsStore.getState().byId)) if (debt.autoPay) ids.add(debt.id);
  return ids;
}

/** Marks due auto-pay bills paid on their due date. Returns the bills it marked. */
export async function applyAutoPay(today: PlainDate = todayPlainDate()): Promise<BillOccurrence[]> {
  const occurrences = Object.values(useBillOccurrencesStore.getState().byId);
  const due = listAutoPayDue(occurrences, listAutoPayItemIds(), today);
  const paid: BillOccurrence[] = [];
  for (const occurrence of due) {
    paid.push(
      await saveOccurrence({
        ...occurrence,
        isPaid: true,
        paidDate: occurrence.dueDate,
        paidBy: PAID_BY_AUTO,
      }),
    );
  }
  return paid;
}
