import { getCurrentUserEmail } from '../storage/currentUser';
import { createId } from '../../functions/createId';
import { findPeriodForDate } from '../../functions/findPeriodForDate';
import type { PlainDate } from '../../functions/plainDate';
import { listLimitsForPeriod } from '../../functions/totalLimitsForPeriod';
import {
  useBillOccurrencesStore,
  useBillsStore,
  usePurchasesStore,
  useSpendingLimitsStore,
} from './entityStores';
import { listPeriods } from './listPeriods';

export interface PurchaseDetails {
  /** Leave out to log a new purchase. */
  id?: string | undefined;
  amountCents: number;
  categoryId: string;
  date: PlainDate;
  note: string;
}

/** Logs or edits a purchase in the pay period its date falls in. Returns a problem to show, or null. */
export async function savePurchase(details: PurchaseDetails): Promise<string | null> {
  const period = findPeriodForDate(details.date, listPeriods());
  if (!period) return 'Pick a date inside one of your pay periods.';
  const existing = details.id ? usePurchasesStore.getState().byId[details.id] : undefined;
  await usePurchasesStore.getState().save({
    id: existing?.id ?? createId(),
    amountCents: details.amountCents,
    categoryId: details.categoryId,
    date: details.date,
    periodId: period.id,
    note: details.note,
    enteredBy: existing?.enteredBy ?? getCurrentUserEmail(),
  });
  return null;
}

export async function removePurchase(id: string): Promise<void> {
  await usePurchasesStore.getState().remove(id);
}

/** One row per category and period, so both of us editing a limit update the same row. */
const limitId = (categoryId: string, periodId: string | null) =>
  `limit_${categoryId}_${periodId ?? 'all'}`;

/**
 * Sets a category's limit for every pay period (periodId null) or for just one.
 * A null amount clears it (a cleared one-period limit falls back to the default).
 */
export async function saveSpendingLimit(
  categoryId: string,
  periodId: string | null,
  amountCents: number | null,
): Promise<void> {
  const store = useSpendingLimitsStore.getState();
  const id = limitId(categoryId, periodId);
  const existing = store.byId[id];
  if (amountCents === null) {
    if (existing && !existing.deleted) await store.remove(id);
    return;
  }
  await store.save({ id, categoryId, periodId, amountCents, deleted: false });
}

/**
 * Changes a category's usual amount for this and future paychecks.
 * Paychecks that already ended keep the old usual amount, so past budgets don't change.
 */
export async function saveDefaultLimit(
  categoryId: string,
  amountCents: number | null,
  today: PlainDate,
): Promise<void> {
  const limits = useSpendingLimitsStore.getState().byId;
  const current = limits[limitId(categoryId, null)];
  const oldAmount = current && !current.deleted ? current.amountCents : null;
  if (oldAmount !== null && oldAmount !== amountCents) {
    for (const period of listPeriods()) {
      if (period.endDate >= today) continue;
      const own = limits[limitId(categoryId, period.id)];
      if (own && !own.deleted) continue;
      await saveSpendingLimit(categoryId, period.id, oldAmount);
    }
  }
  await saveSpendingLimit(categoryId, null, amountCents);
}

export interface MovedToAllowance {
  amountCents: number;
  categoryId: string;
  periodId: string;
}

/**
 * Turns a planned expense in one paycheck (e.g. a date night) into allowance money: its amount
 * is added to that paycheck's allowance for its category, and it leaves the bills list.
 * If it was already paid, the payment is logged as spent from the allowance.
 */
export async function moveToAllowance(occurrenceId: string): Promise<MovedToAllowance | null> {
  const occurrencesStore = useBillOccurrencesStore.getState();
  const occurrence = occurrencesStore.byId[occurrenceId];
  if (!occurrence || occurrence.deleted) return null;
  const { categoryId, periodId } = occurrence;
  const amountCents = occurrence.actualAmountCents ?? occurrence.plannedAmountCents;

  const limits = Object.values(useSpendingLimitsStore.getState().byId);
  const current = listLimitsForPeriod(limits, periodId).get(categoryId) ?? 0;
  await saveSpendingLimit(categoryId, periodId, current + amountCents);
  if (occurrence.isPaid && amountCents > 0) {
    await usePurchasesStore.getState().save({
      id: createId(),
      amountCents,
      categoryId,
      date: occurrence.paidDate ?? occurrence.dueDate,
      periodId,
      note: occurrence.name,
      enteredBy: getCurrentUserEmail(),
    });
  }
  await occurrencesStore.remove(occurrenceId);

  // A one-off planned expense has nothing left once its only paycheck is moved.
  const others = Object.values(useBillOccurrencesStore.getState().byId).filter(
    (row) => row.itemId === occurrence.itemId && !row.deleted,
  );
  const item = useBillsStore.getState().byId[occurrence.itemId];
  if (item && !item.deleted && item.type === 'plannedExpense' && others.length === 0)
    await useBillsStore.getState().remove(item.id);
  return { amountCents, categoryId, periodId };
}

/** Saves suggested allowance amounts (category → cents) for one paycheck only. */
export async function applyAllowanceTrims(
  periodId: string,
  amounts: ReadonlyMap<string, number>,
): Promise<void> {
  for (const [categoryId, amountCents] of amounts) {
    await saveSpendingLimit(categoryId, periodId, amountCents);
  }
}
