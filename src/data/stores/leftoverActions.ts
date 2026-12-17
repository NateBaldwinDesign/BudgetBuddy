import { findPeriodsNeedingDecision } from '../../functions/findPeriodsNeedingDecision';
import { formatShortDate } from '../../functions/formatShortDate';
import type { PlainDate } from '../../functions/plainDate';
import type { PayPeriod } from '../schemas';
import { calculateLeftover } from './carryoverActions';
import { usePayPeriodsStore, useSavingsGoalsStore, useSavingsPlansStore } from './entityStores';
import { listVisible } from './listPeriods';
import { saveSavingsGoal } from './savingsActions';
import { getDatabase } from '../storage/database';
import { saveEntity } from '../storage/saveEntity';
import { getCurrentUserEmail } from '../storage/currentUser';
import { getPeriodTotals } from './usePeriodTotals';
import { withMiniBudgetAccounting } from './miniBudgetReserveActions';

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
  if (goalId) {
    const goal = useSavingsGoalsStore.getState().byId[goalId];
    if (!goal || goal.deleted)
      throw new Error('This savings goal is no longer available. Choose another goal.');
    return goalId;
  }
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
  if (!period || period.deleted || period.leftoverChoice !== null) return;
  const issues = getPeriodTotals(periodId).accountingIssues ?? [];
  if (issues.length > 0)
    throw new Error(
      `Budget balances need your choice before closing this paycheck. ${issues.join(' ')}`,
    );
  const amountCents = calculateLeftover(periodId);
  const database = getDatabase();
  const options = { database, userEmail: getCurrentUserEmail() };
  const saved = await withMiniBudgetAccounting(async () => {
    const goalId =
      decision.choice === 'saved' && amountCents > 0
        ? await findOrCreateSavingsGoal(decision.goalId)
        : null;
    return database.transaction(
      'rw',
      database.payPeriods,
      database.savingsPlans,
      database.outbox,
      async () => {
        const latest = await database.payPeriods.get(periodId);
        if (latest?.leftoverChoice) return null;
        const plan = goalId
          ? await saveEntity(
              'savingsPlans',
              {
                id: `leftover_${period.id}`,
                goalId,
                amountCents,
                date: period.endDate,
                note: `Left over from ${formatShortDate(period.startDate)} paycheck`,
                periodId: period.id,
                isTransferred: false,
                deleted: false,
              },
              options,
            )
          : null;
        const paycheck = await saveEntity(
          'payPeriods',
          {
            ...(latest ?? period),
            leftoverChoice: decision.choice,
            leftoverAmountCents: amountCents,
            status: 'closed',
          },
          options,
        );
        return { plan, paycheck };
      },
    );
  });
  if (!saved) return;
  if (saved.plan) {
    const plan = saved.plan;
    useSavingsPlansStore.setState((state) => ({ byId: { ...state.byId, [plan.id]: plan } }));
  }
  usePayPeriodsStore.setState((state) => ({
    byId: { ...state.byId, [saved.paycheck.id]: saved.paycheck },
  }));
}
