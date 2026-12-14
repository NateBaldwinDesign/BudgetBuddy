import { addMonths, differenceInCalendarDays, differenceInCalendarMonths } from 'date-fns';
import { addDays, fromPlainDate, toPlainDate, type PlainDate } from './plainDate';

export interface GoalProjectionFields {
  balanceCents: number;
  targetCents: number | null;
  targetDate: PlainDate | null;
  regularAmountCents: number;
  frequency: 'paycheck' | 'month';
}

export type GoalProjection =
  | { kind: 'noTarget' }
  | { kind: 'reached' }
  | {
      kind: 'saving';
      leftCents: number;
      /** When the goal is reached at the regular amount, or null with no regular amount. */
      reachDate: PlainDate | null;
      /** What to save each paycheck (or month) to reach the target date, or null with no date. */
      neededCents: number | null;
      /** The regular amount is enough to reach the target date. */
      isOnPace: boolean | null;
    };

/** How a savings goal is going: when it'll be reached, and what's needed to reach it on time. */
export function projectGoal(
  goal: GoalProjectionFields,
  today: PlainDate,
  payPeriodDays: number,
): GoalProjection {
  if (goal.targetCents === null) return { kind: 'noTarget' };
  const leftCents = goal.targetCents - goal.balanceCents;
  if (leftCents <= 0) return { kind: 'reached' };

  const perMonth = goal.frequency === 'month';
  let reachDate: PlainDate | null = null;
  if (goal.regularAmountCents > 0) {
    const steps = Math.ceil(leftCents / goal.regularAmountCents);
    reachDate = perMonth
      ? toPlainDate(addMonths(fromPlainDate(today), steps))
      : addDays(today, steps * payPeriodDays);
  }

  let neededCents: number | null = null;
  if (goal.targetDate) {
    const target = fromPlainDate(goal.targetDate);
    const start = fromPlainDate(today);
    const steps = perMonth
      ? differenceInCalendarMonths(target, start)
      : Math.floor(differenceInCalendarDays(target, start) / payPeriodDays);
    neededCents = Math.ceil(leftCents / Math.max(1, steps));
  }

  return {
    kind: 'saving',
    leftCents,
    reachDate,
    neededCents,
    isOnPace: neededCents === null ? null : goal.regularAmountCents >= neededCents,
  };
}
