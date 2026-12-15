import { useShallow } from 'zustand/react/shallow';
import type { EntityName, EntityOf } from '../schemas';
import { createEntityStore } from './createEntityStore';

export const useCategoriesStore = createEntityStore('categories');
export const useAllowancesStore = createEntityStore('allowances');
export const useBillsStore = createEntityStore('bills');
export const useDebtsStore = createEntityStore('debts');
export const useIncomeSourcesStore = createEntityStore('incomeSources');
export const usePayPeriodsStore = createEntityStore('payPeriods');
export const useBillOccurrencesStore = createEntityStore('billOccurrences');
export const useIncomeEntriesStore = createEntityStore('incomeEntries');
export const usePurchasesStore = createEntityStore('purchases');
export const useSpendingLimitsStore = createEntityStore('spendingLimits');
export const useSavingsGoalsStore = createEntityStore('savingsGoals');
export const useSavingsActivityStore = createEntityStore('savingsActivity');
export const useSavingsPlansStore = createEntityStore('savingsPlans');
export const useMiniBudgetGroupsStore = createEntityStore('miniBudgetGroups');
export const useMiniBudgetLinesStore = createEntityStore('miniBudgetLines');
export const useMiniBudgetFundingStore = createEntityStore('miniBudgetFunding');
export const useMoneyLocationsStore = createEntityStore('moneyLocations');
export const useSettingsStore = createEntityStore('settings');

export const ENTITY_STORES = {
  categories: useCategoriesStore,
  allowances: useAllowancesStore,
  bills: useBillsStore,
  debts: useDebtsStore,
  incomeSources: useIncomeSourcesStore,
  payPeriods: usePayPeriodsStore,
  billOccurrences: useBillOccurrencesStore,
  incomeEntries: useIncomeEntriesStore,
  purchases: usePurchasesStore,
  spendingLimits: useSpendingLimitsStore,
  savingsGoals: useSavingsGoalsStore,
  savingsActivity: useSavingsActivityStore,
  savingsPlans: useSavingsPlansStore,
  miniBudgetGroups: useMiniBudgetGroupsStore,
  miniBudgetLines: useMiniBudgetLinesStore,
  miniBudgetFunding: useMiniBudgetFundingStore,
  moneyLocations: useMoneyLocationsStore,
  settings: useSettingsStore,
} satisfies { [Name in EntityName]: ReturnType<typeof createEntityStore<Name>> };

/** Loads every area from this device (on app start, and after a sync pulls changes). */
export async function loadAllStores(): Promise<void> {
  await Promise.all(Object.values(ENTITY_STORES).map((store) => store.getState().load()));
}

function visibleRows<Row extends { deleted: boolean }>(byId: Record<string, Row>): Row[] {
  return Object.values(byId).filter((row) => !row.deleted);
}

export function useBill(id: string): EntityOf<'bills'> | undefined {
  return useBillsStore((state) => state.byId[id]);
}

export function useCategories(): EntityOf<'categories'>[] {
  return useCategoriesStore(useShallow((state) => visibleRows(state.byId)));
}

export function useAllowances(): EntityOf<'allowances'>[] {
  return useAllowancesStore(useShallow((state) => visibleRows(state.byId)));
}

export function usePurchases(): EntityOf<'purchases'>[] {
  return usePurchasesStore(useShallow((state) => visibleRows(state.byId)));
}

export function useBillOccurrences(): EntityOf<'billOccurrences'>[] {
  return useBillOccurrencesStore(useShallow((state) => visibleRows(state.byId)));
}

export function useIncomeEntries(): EntityOf<'incomeEntries'>[] {
  return useIncomeEntriesStore(useShallow((state) => visibleRows(state.byId)));
}

/** Bill and debt payments planned for one pay period, earliest due first. */
export function useOccurrencesForPeriod(periodId: string): EntityOf<'billOccurrences'>[] {
  return useBillOccurrencesStore(
    useShallow((state) =>
      visibleRows(state.byId)
        .filter((row) => row.periodId === periodId)
        .sort((first, second) => first.dueDate.localeCompare(second.dueDate)),
    ),
  );
}
