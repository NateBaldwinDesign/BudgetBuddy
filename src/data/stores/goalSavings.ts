import { useMemo } from 'react';
import { listGoalSavingsForPeriod, type GoalSavingsLine } from '../../functions/planGoalSavings';
import type { EntityOf } from '../schemas';
import { usePayPeriodsStore, useSavingsActivityStore, useSavingsGoalsStore } from './entityStores';
import { listVisible } from './listPeriods';

function buildLines(
  goalsById: Record<string, EntityOf<'savingsGoals'>>,
  activityById: Record<string, EntityOf<'savingsActivity'>>,
  periodsById: Record<string, EntityOf<'payPeriods'>>,
  periodId: string,
): GoalSavingsLine[] {
  return listGoalSavingsForPeriod(
    listVisible(goalsById),
    Object.values(activityById),
    periodId,
    listVisible(periodsById),
  );
}

/** Each savings goal's planned and saved amount for one paycheck. */
export function getGoalSavingsForPeriod(periodId: string): GoalSavingsLine[] {
  return buildLines(
    useSavingsGoalsStore.getState().byId,
    useSavingsActivityStore.getState().byId,
    usePayPeriodsStore.getState().byId,
    periodId,
  );
}

/** Same as getGoalSavingsForPeriod, updating as goals, savings, or paychecks change. */
export function useGoalSavingsForPeriod(periodId: string): GoalSavingsLine[] {
  const goalsById = useSavingsGoalsStore((state) => state.byId);
  const activityById = useSavingsActivityStore((state) => state.byId);
  const periodsById = usePayPeriodsStore((state) => state.byId);
  return useMemo(
    () => buildLines(goalsById, activityById, periodsById, periodId),
    [goalsById, activityById, periodsById, periodId],
  );
}
