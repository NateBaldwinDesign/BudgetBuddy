import { createId } from '../../functions/createId';
import type { MonthPaycheck } from '../../functions/monthlyAllowances';
import type { PlainDate } from '../../functions/plainDate';
import { goalPaymentId } from '../../functions/planGoalSavings';
import {
  useMoneyLocationsStore,
  useSavingsActivityStore,
  useSavingsGoalsStore,
} from './entityStores';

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
