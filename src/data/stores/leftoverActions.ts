import { findPeriodsNeedingDecision } from '../../functions/findPeriodsNeedingDecision';
import { formatShortDate } from '../../functions/formatShortDate';
import type { PlainDate } from '../../functions/plainDate';
import type { PayPeriod } from '../schemas';
import { calculateLeftover } from './carryoverActions';
import { usePayPeriodsStore, useSavingsGoalsStore } from './entityStores';
import { listVisible } from './listPeriods';
import { addSavingsActivity, saveSavingsGoal } from './savingsActions';

export { calculateLeftover };

export type LeftoverDecision =
  | { choice: 'rolled' }
  /** goalId null makes a "Savings" goal (or uses the one we have). */
  | { choice: 'saved'; goalId: string | null }
  | { choice: 'left' };

export function listPeriodsNeedingDecision(today: PlainDate): PayPeriod[] {
  return findPeriodsNeedingDecision(listVisible(usePayPeriodsStore.getState().byId), today);
}

async function findOrCreateSavingsGoal(goalId: string | null): Promise<string> {
  if (goalId) return goalId;
  const goals = listVisible(useSavingsGoalsStore.getState().byId);
  const existing = goals.find((goal) => goal.name === 'Savings') ?? goals[0];
  return (
    existing?.id ??
    (await saveSavingsGoal({
      name: 'Savings',
      balanceCents: 0,
      targetCents: null,
      targetDate: null,
    }))
  );
}

/**
 * Saves what we chose to do with a finished pay period's leftover money and closes it.
 * "Roll over" shows up as "From last paycheck" on the next paycheck; "save" and "leave" carry nothing.
 * Uses fixed ids, so the same choice made on both phones doesn't count the money twice.
 */
export async function decideLeftover(periodId: string, decision: LeftoverDecision): Promise<void> {
  const period = usePayPeriodsStore.getState().byId[periodId];
  if (!period || period.deleted) return;
  const amountCents = calculateLeftover(periodId);
  if (decision.choice === 'saved' && amountCents > 0) {
    await addSavingsActivity({
      id: `leftover_${period.id}`,
      goalId: await findOrCreateSavingsGoal(decision.goalId),
      amountCents,
      date: period.endDate,
      note: `Left over from ${formatShortDate(period.startDate)} paycheck`,
      periodId: period.id,
    });
  }
  await usePayPeriodsStore.getState().save({
    ...period,
    leftoverChoice: decision.choice,
    leftoverAmountCents: amountCents,
    status: 'closed',
  });
}
