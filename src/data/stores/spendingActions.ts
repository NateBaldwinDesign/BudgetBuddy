import { getCurrentUserEmail } from '../storage/currentUser';
import { createId } from '../../functions/createId';
import { findPeriodForDate } from '../../functions/findPeriodForDate';
import type { PlainDate } from '../../functions/plainDate';
import { usePurchasesStore, useSpendingLimitsStore } from './entityStores';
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
