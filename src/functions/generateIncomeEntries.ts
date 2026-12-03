import type { IncomeSource } from '../data/schemas';
import { createOccurrenceId } from './createId';
import { findPeriodForDate } from './findPeriodForDate';
import type { PeriodDates } from './generatePayPeriods';
import { listScheduleDates } from './listScheduleDates';

export interface IncomeEntryDraft {
  id: string;
  sourceId: string;
  source: IncomeSource['source'];
  name: string;
  date: string;
  periodId: string;
  expectedCents: number;
}

/** Existing entries, including deleted ones, so nothing removed on purpose comes back. */
export interface ExistingIncomeEntry {
  id: string;
  sourceId: string | null;
  periodId: string;
}

/** A paycheck that repeats on a fixed rhythm lands on each payday, even edited or pasted ones. */
export const followsPaydays = (source: IncomeSource) =>
  source.source === 'paycheck' && source.schedule.kind === 'interval';

/** Expected payments from a recurring income source for periods that don't have them yet. */
export function generateIncomeEntries(
  source: IncomeSource,
  periods: readonly PeriodDates[],
  existing: readonly ExistingIncomeEntry[],
): IncomeEntryDraft[] {
  if (!source.active || source.deleted) return [];
  const sorted = [...periods].sort((a, b) => a.startDate.localeCompare(b.startDate));
  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  if (!first || !last) return [];
  const existingIds = new Set(existing.map((entry) => entry.id));
  const draft = (date: string, periodId: string): IncomeEntryDraft => ({
    id: createOccurrenceId(source.id, date),
    sourceId: source.id,
    source: source.source,
    name: source.name,
    date,
    periodId,
    expectedCents: source.amountCents,
  });

  if (followsPaydays(source) && source.schedule.kind === 'interval') {
    const startDate = source.schedule.startDate;
    const paidPeriods = new Set(
      existing.filter((entry) => entry.sourceId === source.id).map((entry) => entry.periodId),
    );
    return sorted
      .filter(
        (period) =>
          period.startDate >= startDate &&
          (!source.endDate || period.startDate <= source.endDate) &&
          !paidPeriods.has(period.id),
      )
      .map((period) => draft(period.startDate, period.id))
      .filter((entry) => !existingIds.has(entry.id));
  }

  return listScheduleDates(source.schedule, first.startDate, last.endDate, source.endDate).flatMap(
    (date) => {
      const period = findPeriodForDate(date, sorted);
      const entry = period ? draft(date, period.id) : null;
      return entry && !existingIds.has(entry.id) ? [entry] : [];
    },
  );
}
