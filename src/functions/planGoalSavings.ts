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
  goalId?: string;
  periodId?: string | null;
}

export interface GoalSavingsPlanFields {
  id: string;
  goalId: string;
  periodId: string;
  amountCents: number;
  isTransferred: boolean;
  transferredCents?: number | undefined;
  deleted: boolean;
}

export interface GoalSavingsLine {
  goalId: string;
  name: string;
  plannedCents: number;
  /** What was checked off as saved this paycheck, or null if not yet. */
  savedCents: number | null;
  planId?: string;
  isTransferred?: boolean;
  pendingCents?: number;
  isPersistent?: boolean;
  error?: string;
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
  plans?: readonly GoalSavingsPlanFields[],
): GoalSavingsLine[] {
  const savedById = new Map(
    activity.filter((row) => !row.deleted).map((row) => [row.id, row.amountCents]),
  );
  const lines: GoalSavingsLine[] = [];
  const representedIds = new Set<string>();
  const recurringIds = new Set(
    (plans ?? []).filter((row) => row.periodId === periodId).map((row) => row.id),
  );
  for (const plan of plans ?? []) {
    if (plan.deleted || plan.periodId !== periodId) continue;
    representedIds.add(plan.id);
    const goal = goals.find((row) => row.id === plan.goalId && !row.deleted);
    const savedCents =
      savedById.get(plan.id) ??
      (plan.transferredCents
        ? plan.transferredCents
        : plan.isTransferred
          ? plan.amountCents
          : null);
    lines.push({
      goalId: plan.goalId,
      name: goal?.name ?? 'Unavailable savings goal',
      plannedCents: plan.amountCents,
      savedCents,
      planId: plan.id,
      isTransferred: plan.isTransferred,
      pendingCents: plan.isTransferred ? 0 : Math.max(0, plan.amountCents - (savedCents ?? 0)),
      isPersistent: true,
      ...(!goal
        ? { error: 'This savings goal is unavailable. Resolve this planned savings entry.' }
        : {}),
    });
  }
  for (const goal of goals) {
    if (goal.deleted) continue;
    const recurringId = goalPaymentId(goal.id, periodId);
    if (recurringIds.has(recurringId)) continue;
    const savedCents = savedById.get(goalPaymentId(goal.id, periodId)) ?? null;
    const left =
      goal.targetCents === null ? Infinity : Math.max(0, goal.targetCents - goal.balanceCents);
    // Once saved, the balance already includes this paycheck's amount.
    const plannedCents = Math.min(
      plannedForPeriod(goal, periodId, periods),
      left + (savedCents ?? 0),
    );
    if (plannedCents > 0 || savedCents !== null) {
      representedIds.add(recurringId);
      lines.push({
        goalId: goal.id,
        name: goal.name,
        plannedCents,
        savedCents,
        ...(plans
          ? {
              isTransferred: savedCents !== null,
              pendingCents: savedCents === null ? plannedCents : 0,
              isPersistent: false,
            }
          : {}),
      });
    }
  }
  for (const row of activity) {
    if (
      !plans ||
      row.deleted ||
      !row.goalId ||
      row.periodId !== periodId ||
      row.id !== goalPaymentId(row.goalId, periodId) ||
      representedIds.has(row.id) ||
      recurringIds.has(row.id)
    )
      continue;
    lines.push({
      goalId: row.goalId,
      name: 'Unavailable savings goal',
      plannedCents: row.amountCents,
      savedCents: row.amountCents,
      isTransferred: true,
      pendingCents: 0,
      error: 'This savings goal is unavailable.',
    });
  }
  return lines;
}

/** Money set aside for goals in a paycheck. After it ends, only what was really saved counts. */
export function totalGoalSavings(lines: readonly GoalSavingsLine[], hasEnded: boolean): number {
  return lines.reduce(
    (sum, line) =>
      sum +
      (line.isPersistent
        ? Math.max(line.plannedCents, line.savedCents ?? 0)
        : (line.savedCents ?? (hasEnded ? 0 : line.plannedCents))),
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
