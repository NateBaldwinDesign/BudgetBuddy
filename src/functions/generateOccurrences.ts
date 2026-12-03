import type { Bill, BillOccurrence, Debt, Schedule } from '../data/schemas';
import { createOccurrenceId } from './createId';
import { findPeriodForDate } from './findPeriodForDate';
import type { PeriodDates } from './generatePayPeriods';
import { listScheduleDates } from './listScheduleDates';
import type { PlainDate } from './plainDate';

/** The parts of a bill or debt that decide when and how much it's due. */
export interface ScheduledItem {
  id: string;
  kind: BillOccurrence['itemKind'];
  name: string;
  categoryId: string;
  amountCents: number;
  schedule: Schedule;
  endDate: PlainDate | null;
  active: boolean;
  deleted: boolean;
}

export type OccurrenceDraft = Pick<
  BillOccurrence,
  | 'id'
  | 'itemId'
  | 'itemKind'
  | 'name'
  | 'categoryId'
  | 'dueDate'
  | 'originalDueDate'
  | 'periodId'
  | 'plannedAmountCents'
>;

/** Existing occurrences, including deleted ones, so nothing removed on purpose comes back. */
export type ExistingOccurrence = Pick<
  BillOccurrence,
  'id' | 'itemId' | 'originalDueDate' | 'deleted'
>;

/** A debt's payments use its planned payment as the amount. */
export function toScheduledItem(item: Bill | Debt): ScheduledItem {
  if ('balanceCents' in item) {
    return { ...item, kind: 'debt', amountCents: item.plannedPaymentCents };
  }
  return { ...item, kind: 'bill' };
}

/** Every due date of the item inside the given pay periods, placed in the period containing it. */
export function listWantedOccurrences(
  item: ScheduledItem,
  periods: readonly PeriodDates[],
): OccurrenceDraft[] {
  if (!item.active || item.deleted) return [];
  const sorted = [...periods].sort((a, b) => a.startDate.localeCompare(b.startDate));
  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  if (!first || !last) return [];
  return listScheduleDates(item.schedule, first.startDate, last.endDate, item.endDate).flatMap(
    (dueDate) => {
      const period = findPeriodForDate(dueDate, sorted);
      if (!period) return [];
      return [
        {
          id: createOccurrenceId(item.id, dueDate),
          itemId: item.id,
          itemKind: item.kind,
          name: item.name,
          categoryId: item.categoryId,
          dueDate,
          originalDueDate: dueDate,
          periodId: period.id,
          plannedAmountCents: item.amountCents,
        },
      ];
    },
  );
}

/**
 * New occurrences for pay periods that don't have them yet. Only dates after the item's latest
 * existing occurrence are added, so keeping old planned bills after a schedule change can't double up.
 */
export function generateOccurrences(
  item: ScheduledItem,
  periods: readonly PeriodDates[],
  existing: readonly ExistingOccurrence[],
): OccurrenceDraft[] {
  const own = existing.filter((occurrence) => occurrence.itemId === item.id);
  const existingIds = new Set(own.map((occurrence) => occurrence.id));
  const latest = own.reduce<PlainDate>(
    (max, occurrence) => (occurrence.originalDueDate > max ? occurrence.originalDueDate : max),
    '',
  );
  return listWantedOccurrences(item, periods).filter(
    (draft) => draft.originalDueDate > latest && !existingIds.has(draft.id),
  );
}
