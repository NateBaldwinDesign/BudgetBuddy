import { addMonths } from 'date-fns';
import type { BalancePoint } from './projectPayoff';
import {
  addDays,
  comparePlainDates,
  fromPlainDate,
  toPlainDate,
  type PlainDate,
} from './plainDate';

export type SavingsFrequency = 'paycheck' | 'month';

export interface SavingsGoalAmounts {
  balanceCents: number;
  targetCents: number;
}

export type SavingsProjection =
  | { status: 'reached' }
  | { status: 'never' }
  | { status: 'saving'; reachDate: PlainDate; depositsLeft: number; points: BalancePoint[] };

/** Looks this far ahead; anything longer is treated as never reached. */
const MAX_YEARS = 50;

/** The date of the `count`th deposit after today. Months count from today so the day doesn't drift. */
export function depositDate(
  today: PlainDate,
  count: number,
  frequency: SavingsFrequency,
  payPeriodDays: number,
): PlainDate {
  return frequency === 'month'
    ? toPlainDate(addMonths(fromPlainDate(today), count))
    : addDays(today, count * payPeriodDays);
}

/** How a savings goal grows with a regular deposit of `amountCents`, until it reaches the target. */
export function projectSavings(
  goal: SavingsGoalAmounts,
  amountCents: number,
  frequency: SavingsFrequency,
  today: PlainDate,
  payPeriodDays: number,
): SavingsProjection {
  const leftCents = goal.targetCents - goal.balanceCents;
  if (leftCents <= 0) return { status: 'reached' };
  if (amountCents <= 0) return { status: 'never' };
  const depositsLeft = Math.ceil(leftCents / amountCents);
  const maxDeposits = frequency === 'month' ? MAX_YEARS * 12 : (MAX_YEARS * 365) / payPeriodDays;
  if (depositsLeft > maxDeposits) return { status: 'never' };
  const reachDate = depositDate(today, depositsLeft, frequency, payPeriodDays);

  const points: BalancePoint[] = [{ date: today, balanceCents: goal.balanceCents }];
  for (let count = 1; count <= depositsLeft; count += 1) {
    points.push({
      date: depositDate(today, count, frequency, payPeriodDays),
      balanceCents: Math.min(goal.targetCents, goal.balanceCents + count * amountCents),
    });
  }
  return { status: 'saving', reachDate, depositsLeft, points };
}

/** The smallest regular amount that reaches the target by `by`, or null if there's no deposit before then. */
export function amountToReachBy(
  goal: SavingsGoalAmounts,
  by: PlainDate,
  frequency: SavingsFrequency,
  today: PlainDate,
  payPeriodDays: number,
): number | null {
  const leftCents = goal.targetCents - goal.balanceCents;
  if (leftCents <= 0) return null;
  let deposits = 0;
  while (comparePlainDates(depositDate(today, deposits + 1, frequency, payPeriodDays), by) <= 0) {
    deposits += 1;
  }
  return deposits === 0 ? null : Math.ceil(leftCents / deposits);
}

/** The date `months` calendar months after today. */
export const monthsFrom = (today: PlainDate, months: number): PlainDate =>
  toPlainDate(addMonths(fromPlainDate(today), months));
