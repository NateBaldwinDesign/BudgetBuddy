import type { IncomeEntry, IncomeSource } from '../data/schemas';
import { followsPaydays, generateIncomeEntries } from './generateIncomeEntries';
import type { PeriodDates } from './generatePayPeriods';
import type { PlainDate } from './plainDate';

export interface IncomeEntryChanges {
  save: IncomeEntry[];
  remove: string[];
}

/**
 * After an income source is edited (or removed), brings its future, not-yet-received payments in
 * line. Amounts changed one at a time are kept. Missing payments are added later by fillUpcoming.
 */
export function updateIncomeEntriesForSource(
  previous: IncomeSource | undefined,
  next: IncomeSource,
  periods: readonly PeriodDates[],
  entries: readonly IncomeEntry[],
  today: PlainDate,
): IncomeEntryChanges {
  const futurePeriods = periods.filter((period) => period.endDate >= today);
  const wanted = generateIncomeEntries(next, futurePeriods, []).filter(
    (draft) => draft.date >= today,
  );
  const keyOf = (date: string, periodId: string) => (followsPaydays(next) ? periodId : date);
  const wantedKeys = new Set(wanted.map((draft) => keyOf(draft.date, draft.periodId)));
  const scheduleChanged = JSON.stringify(previous?.schedule) !== JSON.stringify(next.schedule);

  const changes: IncomeEntryChanges = { save: [], remove: [] };
  for (const entry of entries) {
    if (entry.sourceId !== next.id || entry.isReceived || entry.date < today) continue;
    if (!wantedKeys.has(keyOf(entry.date, entry.periodId))) {
      if (!entry.deleted) changes.remove.push(entry.id);
      continue;
    }
    if (entry.deleted && !scheduleChanged) continue;
    const amountUntouched = !previous || entry.expectedCents === previous.amountCents;
    const updated: IncomeEntry = {
      ...entry,
      name: next.name,
      source: next.source,
      deleted: false,
      expectedCents: amountUntouched ? next.amountCents : entry.expectedCents,
    };
    if (JSON.stringify(updated) !== JSON.stringify(entry)) changes.save.push(updated);
  }
  return changes;
}
