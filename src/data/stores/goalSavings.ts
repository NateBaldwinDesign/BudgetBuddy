import { useMemo } from 'react';
import { listGoalSavingsForPeriod, type GoalSavingsLine } from '../../functions/planGoalSavings';
import { todayPlainDate, type PlainDate } from '../../functions/plainDate';
import type { EntityOf } from '../schemas';
import {
  usePayPeriodsStore,
  useSavingsActivityStore,
  useSavingsGoalsStore,
  useSavingsPlansStore,
} from './entityStores';
import { listVisible } from './listPeriods';

function buildLines(
  goalsById: Record<string, EntityOf<'savingsGoals'>>,
  activityById: Record<string, EntityOf<'savingsActivity'>>,
  periodsById: Record<string, EntityOf<'payPeriods'>>,
  periodId: string,
  plansById: Record<string, EntityOf<'savingsPlans'>>,
  today: PlainDate,
): GoalSavingsLine[] {
  const lines = listGoalSavingsForPeriod(
    listVisible(goalsById),
    Object.values(activityById),
    periodId,
    listVisible(periodsById),
    Object.values(plansById),
  );
  const period = periodsById[periodId];
  return period && period.endDate < today
    ? lines.filter((line) => line.isPersistent || line.savedCents !== null)
    : lines;
}

/** Each savings goal's planned and saved amount for one paycheck. */
export function getGoalSavingsForPeriod(
  periodId: string,
  today: PlainDate = todayPlainDate(),
): GoalSavingsLine[] {
  return buildLines(
    useSavingsGoalsStore.getState().byId,
    useSavingsActivityStore.getState().byId,
    usePayPeriodsStore.getState().byId,
    periodId,
    useSavingsPlansStore.getState().byId,
    today,
  );
}

/** Same as getGoalSavingsForPeriod, updating as goals, savings, or paychecks change. */
export function useGoalSavingsForPeriod(
  periodId: string,
  today: PlainDate = todayPlainDate(),
): GoalSavingsLine[] {
  const goalsById = useSavingsGoalsStore((state) => state.byId);
  const activityById = useSavingsActivityStore((state) => state.byId);
  const periodsById = usePayPeriodsStore((state) => state.byId);
  const plansById = useSavingsPlansStore((state) => state.byId);
  return useMemo(
    () => buildLines(goalsById, activityById, periodsById, periodId, plansById, today),
    [goalsById, activityById, periodsById, periodId, plansById, today],
  );
}
