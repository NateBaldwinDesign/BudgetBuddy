import type { BillOccurrence } from '../data/schemas';
import type { PeriodDates } from './generatePayPeriods';
import {
  listWantedOccurrences,
  type OccurrenceDraft,
  type ScheduledItem,
} from './generateOccurrences';
import type { PlainDate } from './plainDate';

export interface OccurrenceChanges {
  save: BillOccurrence[];
  add: OccurrenceDraft[];
  remove: string[];
}

const isSettled = (occurrence: BillOccurrence) =>
  occurrence.isPaid || occurrence.locked || occurrence.dueDate !== occurrence.originalDueDate;

/**
 * After a bill or debt is edited, brings its future unpaid occurrences in line with it.
 * Paid, moved, locked, and past occurrences never change. Amounts changed by hand are kept.
 * When the item is deleted or paused, all future unpaid occurrences are removed.
 */
export function regenerateFutureOccurrences(
  previous: ScheduledItem | undefined,
  next: ScheduledItem,
  periods: readonly PeriodDates[],
  occurrences: readonly BillOccurrence[],
  today: PlainDate,
): OccurrenceChanges {
  const isGone = next.deleted || !next.active;
  const future = occurrences.filter(
    (occurrence) =>
      occurrence.itemId === next.id && !occurrence.isPaid && occurrence.dueDate >= today,
  );
  const changes: OccurrenceChanges = { save: [], add: [], remove: [] };
  if (isGone) {
    changes.remove = future.filter((occurrence) => !occurrence.deleted).map((o) => o.id);
    return changes;
  }

  const futurePeriods = periods.filter((period) => period.endDate >= today);
  const wanted = listWantedOccurrences(next, futurePeriods).filter(
    (draft) => draft.dueDate >= today,
  );
  const wantedById = new Map(wanted.map((draft) => [draft.id, draft]));
  const ownIds = new Set(
    occurrences.filter((occurrence) => occurrence.itemId === next.id).map((o) => o.id),
  );

  for (const occurrence of future) {
    if (occurrence.deleted || isSettled(occurrence)) continue;
    if (!wantedById.has(occurrence.id)) {
      changes.remove.push(occurrence.id);
      continue;
    }
    const amountUntouched = !previous || occurrence.plannedAmountCents === previous.amountCents;
    const updated: BillOccurrence = {
      ...occurrence,
      name: next.name,
      categoryId: next.categoryId,
      plannedAmountCents: amountUntouched ? next.amountCents : occurrence.plannedAmountCents,
    };
    if (JSON.stringify(updated) !== JSON.stringify(occurrence)) changes.save.push(updated);
  }
  changes.add = wanted.filter((draft) => !ownIds.has(draft.id));
  return changes;
}
