import { useMemo } from 'react';
import type { MonthlyPlan } from '../../functions/monthlyAllowances';
import { isPlainDate, type PlainDate } from '../../functions/plainDate';
import type { EntityOf } from '../schemas';
import {
  useAllowancesStore,
  usePayPeriodsStore,
  useSettingsStore,
  useAllowanceFundingChangesStore,
  usePurchasesStore,
} from './entityStores';
import { listVisible } from './listPeriods';

function buildPlan(
  allowancesById: Record<string, EntityOf<'allowances'>>,
  periodsById: Record<string, EntityOf<'payPeriods'>>,
  trackingStartDate: PlainDate | undefined,
  fundingChanges: readonly EntityOf<'allowanceFundingChanges'>[] = [],
  purchases: readonly EntityOf<'purchases'>[] = [],
): MonthlyPlan {
  return {
    ...(trackingStartDate ? { trackingStartDate } : {}),
    monthlyIds: new Set(
      listVisible(allowancesById)
        .filter((allowance) => allowance.frequency === 'month')
        .map((allowance) => allowance.id),
    ),
    periods: listVisible(periodsById),
    fundingChanges,
    purchases,
    paycheckById: new Map(
      listVisible(allowancesById).map((allowance) => [allowance.id, allowance.monthPaycheck]),
    ),
  };
}

function trackingStartDateFrom(
  settingsById: Record<string, EntityOf<'settings'>>,
): PlainDate | undefined {
  const setting = settingsById.budgetStartDate ?? settingsById.anchorPayday;
  return setting && !setting.deleted && isPlainDate(setting.value) ? setting.value : undefined;
}

/** Which allowances are monthly, and the paychecks to split them across. */
export function getMonthlyPlan(): MonthlyPlan {
  return buildPlan(
    useAllowancesStore.getState().byId,
    usePayPeriodsStore.getState().byId,
    trackingStartDateFrom(useSettingsStore.getState().byId),
    Object.values(useAllowanceFundingChangesStore.getState().byId),
    Object.values(usePurchasesStore.getState().byId),
  );
}

/** Same as getMonthlyPlan, updating as allowances or paychecks change. */
export function useMonthlyPlan(): MonthlyPlan {
  const allowancesById = useAllowancesStore((state) => state.byId);
  const periodsById = usePayPeriodsStore((state) => state.byId);
  const trackingStartDate = useSettingsStore((state) => trackingStartDateFrom(state.byId));
  const changes = useAllowanceFundingChangesStore((state) => state.byId);
  const purchases = usePurchasesStore((state) => state.byId);
  return useMemo(
    () =>
      buildPlan(
        allowancesById,
        periodsById,
        trackingStartDate,
        Object.values(changes),
        Object.values(purchases),
      ),
    [allowancesById, periodsById, trackingStartDate, changes, purchases],
  );
}
