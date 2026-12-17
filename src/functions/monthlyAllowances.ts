import { format } from 'date-fns';
import type { AllowanceFundingChange, Purchase } from '../data/schemas';
import { comparePlainDates, fromPlainDate, type PlainDate } from './plainDate';

export interface PeriodStart {
  id: string;
  startDate: PlainDate;
  endDate?: PlainDate;
}

/** Which paycheck of the month a monthly allowance goes on, or split across all of them. */
export type MonthPaycheck = 'split' | 'first' | 'second';

/** Which allowances are set per month, and the paychecks used to group them into months. */
export interface MonthlyPlan {
  monthlyIds: ReadonlySet<string>;
  periods: readonly PeriodStart[];
  /** Missing allowances are split evenly. */
  paycheckById?: ReadonlyMap<string, MonthPaycheck>;
  /** First payday tracked by this budget; absent when its history boundary is unknown. */
  trackingStartDate?: PlainDate;
  fundingChanges?: readonly AllowanceFundingChange[];
  purchases?: readonly Purchase[];
}

/** Which paycheck a monthly allowance goes on; "split" when not set. */
export function paycheckFor(plan: MonthlyPlan, allowanceId: string): MonthPaycheck {
  return plan.paycheckById?.get(allowanceId) ?? 'split';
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

/** The paycheck a "second" allowance period starts on in each month, oldest first. */
function listSecondPaycheckIds(sorted: readonly PeriodStart[]): Set<string> {
  const byMonth = new Map<string, string[]>();
  for (const period of sorted) {
    const month = period.startDate.slice(0, 7);
    byMonth.set(month, [...(byMonth.get(month) ?? []), period.id]);
  }
  return new Set([...byMonth.values()].map((ids) => ids[Math.min(1, ids.length - 1)] ?? ''));
}

/**
 * The paychecks whose spending counts against the same allowance amount as this one, oldest
 * first. A "second" allowance runs from a month's 2nd paycheck until the next month's 2nd
 * paycheck, then starts fresh. "first" and "split" use the calendar month.
 */
export function listAllowancePeriodIds(
  periods: readonly PeriodStart[],
  periodId: string,
  paycheck: MonthPaycheck,
): string[] {
  if (paycheck !== 'second') return listMonthPeriodIds(periods, periodId);
  const sorted = [...periods].sort((a, b) => a.startDate.localeCompare(b.startDate));
  const index = sorted.findIndex((period) => period.id === periodId);
  if (index === -1) return [periodId];
  const starts = listSecondPaycheckIds(sorted);
  let first = index;
  while (first > 0 && !starts.has(sorted[first]?.id ?? '')) first -= 1;
  let last = index;
  while (last + 1 < sorted.length && !starts.has(sorted[last + 1]?.id ?? '')) last += 1;
  return sorted.slice(first, last + 1).map((period) => period.id);
}

/** Whether a second-paycheck allowance's funding is missing or predates known tracking. */
export function hasUntrackedAllowanceFunding(
  plan: MonthlyPlan,
  periodId: string,
  allowanceId: string,
): boolean {
  if (!plan.monthlyIds.has(allowanceId) || paycheckFor(plan, allowanceId) !== 'second')
    return false;
  const period = plan.periods.find((row) => row.id === periodId);
  if (
    !period ||
    (plan.trackingStartDate && comparePlainDates(period.startDate, plan.trackingStartDate) < 0)
  )
    return false;
  const startId = listAllowancePeriodIds(plan.periods, periodId, 'second')[0];
  const start = plan.periods.find((row) => row.id === startId);
  if (!start) return false;
  const monthIds = listMonthPeriodIds(plan.periods, start.id);
  // A truncated cycle can begin on the first known paycheck, without its funding paycheck.
  return (
    !isChosenPaycheck(monthIds.length, monthIds.indexOf(start.id), 'second') ||
    Boolean(
      plan.trackingStartDate && comparePlainDates(start.startDate, plan.trackingStartDate) < 0,
    )
  );
}

/**
 * The first paycheck of the month this paycheck's allowance period started in. That's where a
 * "this month only" amount is stored.
 */
export function allowanceMonthStartId(
  periods: readonly PeriodStart[],
  periodId: string,
  paycheck: MonthPaycheck,
): string {
  const startId = listAllowancePeriodIds(periods, periodId, paycheck)[0] ?? periodId;
  return listMonthPeriodIds(periods, startId)[0] ?? startId;
}

/** "Dec 19 – Jan 15" for a "second" allowance period, otherwise the month, like "January". */
export function formatAllowancePeriodLabel(
  periods: readonly PeriodStart[],
  periodId: string,
  paycheck: MonthPaycheck,
): string {
  if (paycheck !== 'second') return formatMonthName(periods, periodId);
  const ids = listAllowancePeriodIds(periods, periodId, paycheck);
  const first = periods.find((period) => period.id === ids[0]);
  const last = periods.find((period) => period.id === ids[ids.length - 1]);
  if (!first || !last) return formatMonthName(periods, periodId);
  const short = (date: PlainDate) => format(fromPlainDate(date), 'MMM d');
  return `${short(first.startDate)} – ${short(last.endDate ?? last.startDate)}`;
}
