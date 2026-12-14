import { format } from 'date-fns';
import { fromPlainDate, type PlainDate } from './plainDate';

export interface PeriodStart {
  id: string;
  startDate: PlainDate;
}

/** Which paycheck of the month a monthly allowance goes on, or split across all of them. */
export type MonthPaycheck = 'split' | 'first' | 'second';

/** Which allowances are set per month, and the paychecks used to group them into months. */
export interface MonthlyPlan {
  monthlyIds: ReadonlySet<string>;
  periods: readonly PeriodStart[];
  /** Missing allowances are split evenly. */
  paycheckById?: ReadonlyMap<string, MonthPaycheck>;
}

/** The paychecks that start in the same month as this one, oldest first. */
export function listMonthPeriodIds(periods: readonly PeriodStart[], periodId: string): string[] {
  const period = periods.find((row) => row.id === periodId);
  if (!period) return [periodId];
  const month = period.startDate.slice(0, 7);
  return periods
    .filter((row) => row.startDate.slice(0, 7) === month)
    .sort((a, b) => a.startDate.localeCompare(b.startDate))
    .map((row) => row.id);
}

/** "2026-01-16" → "January". */
export function formatMonthName(periods: readonly PeriodStart[], periodId: string): string {
  const period = periods.find((row) => row.id === periodId);
  return period ? format(fromPlainDate(period.startDate), 'MMMM') : 'This month';
}

/** Splits cents into equal parts; leftover cents go to the earliest parts so they add up. */
export function splitEvenly(totalCents: number, parts: number): number[] {
  const sign = totalCents < 0 ? -1 : 1;
  const absolute = Math.abs(totalCents);
  const base = Math.floor(absolute / parts);
  const extra = absolute - base * parts;
  return Array.from({ length: parts }, (_, index) => sign * (base + (index < extra ? 1 : 0)) || 0);
}

/** Whether this paycheck is the one a "first"/"second" monthly allowance lands on ("split" is all). */
export function isChosenPaycheck(
  paycheckCount: number,
  index: number,
  paycheck: MonthPaycheck,
): boolean {
  if (paycheck === 'split') return true;
  return index === Math.min(paycheck === 'first' ? 0 : 1, paycheckCount - 1);
}

/**
 * A paycheck's part of a monthly amount. "first"/"second" put it all on that paycheck (the last
 * one, if the month has no second yet); a third paycheck in the month gets nothing.
 */
export function shareForPaycheck(
  monthCents: number,
  paycheckCount: number,
  index: number,
  paycheck: MonthPaycheck,
): number {
  if (paycheck === 'split') return splitEvenly(monthCents, paycheckCount)[index] ?? 0;
  return isChosenPaycheck(paycheckCount, index, paycheck) ? monthCents : 0;
}
