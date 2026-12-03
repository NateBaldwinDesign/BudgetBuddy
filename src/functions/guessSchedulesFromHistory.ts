import type { Bill, Schedule } from '../data/schemas';
import type { LegacyBillRow, LegacyPeriod } from './parseLegacyPeriodCsv';
import { fromPlainDate, type PlainDate } from './plainDate';

export interface GuessedBill {
  /** Stable key for this bill across tabs: company, category, and which repeat it is in a tab. */
  key: string;
  name: string;
  categoryName: string;
  amountCents: number;
  amountKind: Bill['amountKind'];
  autoPay: boolean;
  schedule: Schedule;
}

const DAY_MS = 86_400_000;
const daysBetween = (first: PlainDate, second: PlainDate) =>
  Math.round((fromPlainDate(second).getTime() - fromPlainDate(first).getTime()) / DAY_MS);

function mostCommonDay(dates: readonly PlainDate[]): number {
  const counts = new Map<number, number>();
  for (const date of dates) {
    const day = Number(date.slice(8, 10));
    counts.set(day, (counts.get(day) ?? 0) + 1);
  }
  // Ties go to the latest date's day (dates are sorted oldest first).
  let bestDay = Number((dates.at(-1) ?? '').slice(8, 10));
  for (const [day, count] of counts) {
    if (count > (counts.get(bestDay) ?? 0)) bestDay = day;
  }
  return bestDay;
}

function guessSchedule(dates: readonly PlainDate[]): Schedule {
  const latest = dates.at(-1) ?? '';
  const gaps = dates.slice(1).map((date, index) => daysBetween(dates[index] ?? date, date));
  if (gaps.length > 0 && gaps.every((gap) => gap >= 13 && gap <= 15)) {
    return { kind: 'interval', every: 2, unit: 'week', startDate: latest };
  }
  return { kind: 'monthlyOnDay', day: mostCommonDay(dates) };
}

/**
 * Turns bill rows from one or more old tabs into one bill each, guessing how often it repeats
 * from the dates it appeared on. Every guess is reviewed before anything is created.
 */
export function guessSchedulesFromHistory(periods: readonly LegacyPeriod[]): GuessedBill[] {
  const groups = new Map<string, LegacyBillRow[]>();
  for (const period of periods) {
    const seen = new Map<string, number>();
    for (const row of period.bills) {
      const base = `${row.company}|${row.categoryName}`.toLowerCase();
      const repeat = seen.get(base) ?? 0;
      seen.set(base, repeat + 1);
      const key = `${base}|${repeat}`;
      groups.set(key, [...(groups.get(key) ?? []), row]);
    }
  }

  return [...groups].map(([key, rows]) => {
    const sorted = [...rows].sort((a, b) => a.date.localeCompare(b.date));
    const dates = [...new Set(sorted.map((row) => row.date))];
    const latest = sorted.at(-1) ?? rows[0];
    const repeat = Number(key.split('|').at(-1));
    const amounts = new Set(rows.map((row) => row.amountCents));
    return {
      key,
      name: repeat > 0 ? `${latest?.company} (${repeat + 1})` : (latest?.company ?? ''),
      categoryName: latest?.categoryName ?? '',
      amountCents: latest?.amountCents ?? 0,
      amountKind: amounts.size > 1 ? 'estimated' : 'fixed',
      autoPay: latest?.autoPay ?? false,
      schedule: guessSchedule(dates),
    };
  });
}
