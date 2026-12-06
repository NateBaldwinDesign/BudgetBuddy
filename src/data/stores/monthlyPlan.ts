import { useMemo } from 'react';
import type { MonthlyPlan } from '../../functions/monthlyAllowances';
import type { EntityOf } from '../schemas';
import { useAllowancesStore, usePayPeriodsStore } from './entityStores';
import { listVisible } from './listPeriods';

function buildPlan(
  allowancesById: Record<string, EntityOf<'allowances'>>,
  periodsById: Record<string, EntityOf<'payPeriods'>>,
): MonthlyPlan {
  return {
    monthlyIds: new Set(
      listVisible(allowancesById)
        .filter((allowance) => allowance.frequency === 'month')
        .map((allowance) => allowance.id),
    ),
    periods: listVisible(periodsById),
    paycheckById: new Map(
      listVisible(allowancesById).map((allowance) => [allowance.id, allowance.monthPaycheck]),
    ),
  };
}

/** Which allowances are monthly, and the paychecks to split them across. */
export function getMonthlyPlan(): MonthlyPlan {
  return buildPlan(useAllowancesStore.getState().byId, usePayPeriodsStore.getState().byId);
}

/** Same as getMonthlyPlan, updating as allowances or paychecks change. */
export function useMonthlyPlan(): MonthlyPlan {
  const allowancesById = useAllowancesStore((state) => state.byId);
  const periodsById = usePayPeriodsStore((state) => state.byId);
  return useMemo(() => buildPlan(allowancesById, periodsById), [allowancesById, periodsById]);
}
