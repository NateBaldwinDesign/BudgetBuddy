import { findPeriodsNeedingDecision } from '../../functions/findPeriodsNeedingDecision';
import { formatShortDate } from '../../functions/formatShortDate';
import type { PlainDate } from '../../functions/plainDate';
import { summarizePeriod } from '../../functions/summarizePeriod';
import type { PayPeriod } from '../schemas';
import {
  useBillOccurrencesStore,
  useBillsStore,
  useIncomeEntriesStore,
  usePayPeriodsStore,
  usePurchasesStore,
  useSavingsGoalsStore,
} from './entityStores';
import { listPeriods, listVisible } from './listPeriods';
import { addSavingsActivity, saveSavingsGoal } from './savingsActions';

export type LeftoverDecision =
  | { choice: 'rolled' }
  /** goalId null makes a "Savings" goal (or uses the one we have). */
  | { choice: 'saved'; goalId: string | null }
  | { choice: 'left' };

/** What's left in a pay period: money in, minus bills and planned expenses, minus what we spent. */
export function calculateLeftover(periodId: string): number {
  const inPeriod = <Row extends { periodId: string | null; deleted: boolean }>(
    byId: Record<string, Row>,
  ) => listVisible(byId).filter((row) => row.periodId === periodId);
  const plannedExpenseItemIds = new Set(
    listVisible(useBillsStore.getState().byId)
      .filter((bill) => bill.type === 'plannedExpense')
      .map((bill) => bill.id),
  );
  const totals = summarizePeriod({
    income: inPeriod(useIncomeEntriesStore.getState().byId),
    occurrences: inPeriod(useBillOccurrencesStore.getState().byId),
    plannedExpenseItemIds,
    limitsTotalCents: 0,
    // Every purchase is subtracted below, assigned or not.
    unassignedSpentCents: 0,
  });
  const spent = inPeriod(usePurchasesStore.getState().byId).reduce(
    (sum, purchase) => sum + purchase.amountCents,
    0,
  );
  return totals.leftAfterBills - spent;
}

export function listPeriodsNeedingDecision(today: PlainDate): PayPeriod[] {
  return findPeriodsNeedingDecision(listVisible(usePayPeriodsStore.getState().byId), today);
}

async function rollIntoNextPeriod(period: PayPeriod, amountCents: number): Promise<void> {
  const next = listPeriods().find((candidate) => candidate.startDate > period.startDate);
  if (!next || amountCents === 0) return;
  const label = amountCents > 0 ? 'Left over' : 'Short';
  await useIncomeEntriesStore.getState().save({
    id: `rollover_${period.id}`,
    sourceId: null,
    source: 'other',
    name: `${label} from ${formatShortDate(period.startDate)} paycheck`,
    date: next.startDate,
    periodId: next.id,
    expectedCents: amountCents,
    actualCents: amountCents,
    isReceived: true,
    notes: '',
    deleted: false,
  });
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
 * Uses fixed ids, so the same choice made on both phones doesn't count the money twice.
 */
export async function decideLeftover(periodId: string, decision: LeftoverDecision): Promise<void> {
  const period = usePayPeriodsStore.getState().byId[periodId];
  if (!period || period.deleted) return;
  const amountCents = calculateLeftover(periodId);
  if (decision.choice === 'rolled') await rollIntoNextPeriod(period, amountCents);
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
