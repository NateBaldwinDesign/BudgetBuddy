import { createId } from '../../functions/createId';
import { findPeriodForDate } from '../../functions/findPeriodForDate';
import type { MonthPaycheck } from '../../functions/monthlyAllowances';
import type { PlainDate } from '../../functions/plainDate';
import { goalPaymentId } from '../../functions/planGoalSavings';
import { SavingsActivitySchema, SavingsGoalSchema } from '../schemas';
import { getDatabase } from '../storage/database';
import { saveEntity } from '../storage/saveEntity';
import {
  useMoneyLocationsStore,
  useSavingsActivityStore,
  useSavingsGoalsStore,
} from './entityStores';
import { listPeriods } from './listPeriods';

export interface SavingsGoalDetails {
  /** Leave out to add a new goal. */
  id?: string | undefined;
  name: string;
  balanceCents: number;
  targetCents: number | null;
  targetDate: PlainDate | null;
  regularAmountCents?: number;
  frequency?: 'paycheck' | 'month';
  monthPaycheck?: MonthPaycheck;
}

/** Adds or edits a savings goal. Returns its id. */
export async function saveSavingsGoal(details: SavingsGoalDetails): Promise<string> {
  const id = details.id ?? createId();
  await useSavingsGoalsStore.getState().save({ ...details, id });
  return id;
}

export async function removeSavingsGoal(id: string): Promise<void> {
  await useSavingsGoalsStore.getState().remove(id);
}

export interface SavingsActivityDetails {
  /** A fixed id makes this safe to repeat (e.g. both of us saving the same leftover). */
  id?: string;
  goalId: string;
  /** Positive to add money, negative to take it out. */
  amountCents: number;
  date: PlainDate;
  note: string;
  periodId?: string | null;
}

/** Records money added to or taken from a goal, and updates the goal's balance. */
export async function addSavingsActivity(details: SavingsActivityDetails): Promise<void> {
  const goal = useSavingsGoalsStore.getState().byId[details.goalId];
  if (!goal || goal.deleted) return;
  const activityStore = useSavingsActivityStore.getState();
  if (details.id && activityStore.byId[details.id]?.deleted === false) return;
  await activityStore.save({
    id: details.id ?? createId(),
    goalId: details.goalId,
    amountCents: details.amountCents,
    date: details.date,
    note: details.note,
    periodId: details.periodId ?? null,
  });
  await useSavingsGoalsStore
    .getState()
    .save({ ...goal, balanceCents: goal.balanceCents + details.amountCents });
}

export interface GoalSavedDetails {
  goalId: string;
  periodId: string;
  amountCents: number;
  date: PlainDate;
}

export interface SavingsTransferDetails {
  goalId: string;
  amountCents: number;
  date: PlainDate;
  note: string;
}

/** Adds a transfer to the goal's saved total for its paycheck, never to purchases. */
export async function saveSavingsTransfer(details: SavingsTransferDetails): Promise<string | null> {
  if (!Number.isSafeInteger(details.amountCents) || details.amountCents <= 0)
    return 'Enter an amount greater than zero.';
  const period = findPeriodForDate(details.date, listPeriods());
  if (!period) return 'Pick a date inside one of your pay periods.';
  const goal = useSavingsGoalsStore.getState().byId[details.goalId];
  if (!goal || goal.deleted) return 'Pick an existing savings goal.';
  const database = getDatabase();
  const id = goalPaymentId(goal.id, period.id);
  const saved = await database.transaction(
    'rw',
    [database.savingsActivity, database.savingsGoals, database.outbox],
    async () => {
      const currentGoal = SavingsGoalSchema.safeParse(
        (await database.savingsGoals.get(goal.id)) ?? goal,
      );
      if (!currentGoal.success || currentGoal.data.deleted)
        throw new Error('This savings goal is no longer available. Pick another goal.');
      const existing =
        (await database.savingsActivity.get(id)) ?? useSavingsActivityStore.getState().byId[id];
      const currentActivity = existing ? SavingsActivitySchema.safeParse(existing) : null;
      if (currentActivity && !currentActivity.success)
        throw new Error('The saved amount for this goal could not be read. Check your savings.');
      const previous = currentActivity?.data;
      const activity = await saveEntity('savingsActivity', {
        id,
        goalId: goal.id,
        periodId: period.id,
        amountCents:
          (previous && !previous.deleted ? previous.amountCents : 0) + details.amountCents,
        date: details.date,
        note: details.note.trim() || previous?.note || 'Saved from paycheck',
        deleted: false,
      });
      const updatedGoal = await saveEntity('savingsGoals', {
        ...currentGoal.data,
        balanceCents: currentGoal.data.balanceCents + details.amountCents,
      });
      return { activity, goal: updatedGoal };
    },
  );
  useSavingsActivityStore.setState((state) => ({
    byId: { ...state.byId, [saved.activity.id]: saved.activity },
  }));
  useSavingsGoalsStore.setState((state) => ({
    byId: { ...state.byId, [saved.goal.id]: saved.goal },
  }));
  return null;
}

/**
 * Checks off a goal's savings for one paycheck. Saving again changes the amount; the goal's
 * balance moves by the difference. Only this device adjusts the balance (like debt payments).
 */
export async function markGoalSaved(details: GoalSavedDetails): Promise<void> {
  const goal = useSavingsGoalsStore.getState().byId[details.goalId];
  if (!goal || goal.deleted) return;
  const id = goalPaymentId(details.goalId, details.periodId);
  const existing = useSavingsActivityStore.getState().byId[id];
  const previousCents = existing && !existing.deleted ? existing.amountCents : 0;
  if (existing && !existing.deleted && previousCents === details.amountCents) return;
  await useSavingsActivityStore.getState().save({
    id,
    goalId: details.goalId,
    amountCents: details.amountCents,
    date: details.date,
    note: 'Saved from paycheck',
    periodId: details.periodId,
    deleted: false,
  });
  await useSavingsGoalsStore.getState().save({
    ...goal,
    balanceCents: goal.balanceCents + details.amountCents - previousCents,
  });
}

/** Unchecks a goal's savings for one paycheck and takes the money back out of its balance. */
export async function markGoalUnsaved(goalId: string, periodId: string): Promise<void> {
  const id = goalPaymentId(goalId, periodId);
  const existing = useSavingsActivityStore.getState().byId[id];
  if (!existing || existing.deleted) return;
  await useSavingsActivityStore.getState().remove(id);
  const goal = useSavingsGoalsStore.getState().byId[goalId];
  if (!goal || goal.deleted) return;
  await useSavingsGoalsStore
    .getState()
    .save({ ...goal, balanceCents: goal.balanceCents - existing.amountCents });
}

export interface MoneyLocationDetails {
  id?: string | undefined;
  nickname: string;
  balanceCents: number;
  /** No longer used (decision 0038); kept so the sheet column still reads. */
  countsTowardBudget?: boolean;
}

/** Adds or edits a place our money is kept (a nickname and balance only). Returns its id. */
export async function saveMoneyLocation(details: MoneyLocationDetails): Promise<string> {
  const id = details.id ?? createId();
  await useMoneyLocationsStore.getState().save({ ...details, id });
  return id;
}

export async function removeMoneyLocation(id: string): Promise<void> {
  await useMoneyLocationsStore.getState().remove(id);
}
