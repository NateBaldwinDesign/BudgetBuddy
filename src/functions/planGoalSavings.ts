import { formatMoney } from './formatMoney';
import {
  listMonthPeriodIds,
  shareForPaycheck,
  type MonthPaycheck,
  type PeriodStart,
} from './monthlyAllowances';

export interface GoalPlanFields {
  id: string;
  name: string;
  balanceCents: number;
  targetCents: number | null;
  regularAmountCents: number;
  frequency: 'paycheck' | 'month';
  monthPaycheck: MonthPaycheck;
  deleted: boolean;
}

export interface GoalActivityFields {
  id: string;
  amountCents: number;
  deleted: boolean;
}

export interface GoalSavingsLine {
  goalId: string;
  name: string;
  plannedCents: number;
  /** What was checked off as saved this paycheck, or null if not yet. */
  savedCents: number | null;
}

/** The fixed ID of a goal's "Saved" check-off for one paycheck, so it's only counted once. */
export function goalPaymentId(goalId: string, periodId: string): string {
  return `goal_${goalId}_${periodId}`;
}

function plannedForPeriod(
  goal: GoalPlanFields,
  periodId: string,
  periods: readonly PeriodStart[],
): number {
  if (goal.frequency === 'paycheck') return goal.regularAmountCents;
  const monthIds = listMonthPeriodIds(periods, periodId);
  return shareForPaycheck(
    goal.regularAmountCents,
    monthIds.length,
    monthIds.indexOf(periodId),
    goal.monthPaycheck,
  );
}

/** Each savings goal's planned amount for one paycheck, and what was saved toward it. */
export function listGoalSavingsForPeriod(
  goals: readonly GoalPlanFields[],
  activity: readonly GoalActivityFields[],
  periodId: string,
  periods: readonly PeriodStart[],
): GoalSavingsLine[] {
  const savedById = new Map(
    activity.filter((row) => !row.deleted).map((row) => [row.id, row.amountCents]),
  );
  const lines: GoalSavingsLine[] = [];
  for (const goal of goals) {
    if (goal.deleted) continue;
    const savedCents = savedById.get(goalPaymentId(goal.id, periodId)) ?? null;
    const left =
      goal.targetCents === null ? Infinity : Math.max(0, goal.targetCents - goal.balanceCents);
    // Once saved, the balance already includes this paycheck's amount.
    const plannedCents = Math.min(
      plannedForPeriod(goal, periodId, periods),
      left + (savedCents ?? 0),
    );
    if (plannedCents > 0 || savedCents !== null) {
      lines.push({ goalId: goal.id, name: goal.name, plannedCents, savedCents });
    }
  }
  return lines;
}

/** Money set aside for goals in a paycheck. After it ends, only what was really saved counts. */
export function totalGoalSavings(lines: readonly GoalSavingsLine[], hasEnded: boolean): number {
  return lines.reduce(
    (sum, line) => sum + (line.savedCents ?? (hasEnded ? 0 : line.plannedCents)),
    0,
  );
}

/** "Saving $200.00 each paycheck", or null when the goal has no regular amount. */
export function describeGoalPlan(
  goal: Pick<GoalPlanFields, 'regularAmountCents' | 'frequency' | 'monthPaycheck'>,
): string | null {
  if (goal.regularAmountCents <= 0) return null;
  const base = `Saving ${formatMoney(goal.regularAmountCents)} each ${goal.frequency}`;
  if (goal.frequency === 'paycheck' || goal.monthPaycheck === 'split') return base;
  return `${base}, on the ${goal.monthPaycheck === 'first' ? '1st' : '2nd'} paycheck`;
}
