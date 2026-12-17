import { useShallow } from 'zustand/react/shallow';
import { ENTITY_NAMES, type EntityName, type EntityOf } from '../schemas';
import { createEntityStore, readValidatedEntityRows, type LoadStatus } from './createEntityStore';
import { getDatabase, type BudgetDatabase } from '../storage/database';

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
export const useAllowanceFundingChangesStore = createEntityStore('allowanceFundingChanges');
export const useSavingsGoalsStore = createEntityStore('savingsGoals');
export const useSavingsActivityStore = createEntityStore('savingsActivity');
export const useSavingsPlansStore = createEntityStore('savingsPlans');
export const useMiniBudgetGroupsStore = createEntityStore('miniBudgetGroups');
export const useMiniBudgetLinesStore = createEntityStore('miniBudgetLines');
export const useMiniBudgetFundingStore = createEntityStore('miniBudgetFunding');
export const useMiniBudgetSavingsLinksStore = createEntityStore('miniBudgetSavingsLinks');
export const useMiniBudgetReleasesStore = createEntityStore('miniBudgetReleases');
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
  allowanceFundingChanges: useAllowanceFundingChangesStore,
  savingsGoals: useSavingsGoalsStore,
  savingsActivity: useSavingsActivityStore,
  savingsPlans: useSavingsPlansStore,
  miniBudgetGroups: useMiniBudgetGroupsStore,
  miniBudgetLines: useMiniBudgetLinesStore,
  miniBudgetFunding: useMiniBudgetFundingStore,
  miniBudgetSavingsLinks: useMiniBudgetSavingsLinksStore,
  miniBudgetReleases: useMiniBudgetReleasesStore,
  moneyLocations: useMoneyLocationsStore,
  settings: useSettingsStore,
} satisfies { [Name in EntityName]: ReturnType<typeof createEntityStore<Name>> };

/** Loads every area from this device (on app start, and after a sync pulls changes). */
export async function loadAllStores(): Promise<void> {
  const stores: {
    getState: () => { status: LoadStatus };
    setState: (state: { status: LoadStatus; error: string | null }) => void;
  }[] = Object.values(ENTITY_STORES);
  for (const store of stores) {
    if (store.getState().status !== 'ready') store.setState({ status: 'loading', error: null });
  }
  const database = getDatabase();
  try {
    const snapshot = await database.transaction(
      'r',
      ENTITY_NAMES.map((entity) => database.entityTable(entity)),
      () =>
        Promise.all(
          ENTITY_NAMES.map(async (entity) => ({
            entity,
            rows: await readValidatedEntityRows(entity, database),
          })),
        ),
    );
    const publish = <Name extends EntityName>(entity: Name, rows: EntityOf<Name>[]) => {
      const store = ENTITY_STORES[entity] as ReturnType<typeof createEntityStore<Name>>;
      store.setState({
        byId: Object.fromEntries(rows.map((row) => [row.id, row])),
        status: 'ready',
        error: null,
      });
    };
    for (const { entity, rows } of snapshot) publish(entity, rows);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    for (const store of stores) store.setState({ status: 'error', error: message });
    throw error;
  }
  await reconcileMiniBudgetSavingsAfterValidation();
}

/** Never generate savings withdrawals or a summary from partial pulls or unresolved sources. */
export async function reconcileMiniBudgetSavingsAfterValidation(
  database: BudgetDatabase = getDatabase(),
): Promise<void> {
  const failed = Object.values(ENTITY_STORES).find((store) => store.getState().status === 'error');
  if (failed) throw new Error(failed.getState().error ?? 'Stored budget data could not be read.');
  if ((await database.conflicts.count()) > 0)
    throw new Error('Choose which changes to keep before updating mini budget savings.');
  const attention = (await database.syncMeta.get('sheetNeedsAttention'))?.value;
  if (Array.isArray(attention) && attention.length > 0)
    throw new Error('Check Sheet needs attention before updating mini budget savings.');
  if (
    !useAllowancesStore
      .getState()
      .list()
      .some((row) => row.kind === 'miniBudget')
  )
    return;
  const { reconcileMiniBudgetSavings } = await import('./miniBudgetReserveActions');
  await reconcileMiniBudgetSavings();
  const { getMiniBudgetAccounting } = await import('./miniBudgetSetAside');
  if (getMiniBudgetAccounting().issues.length > 0)
    throw new Error(
      'Mini budget money needs your attention before the budget summary can be updated.',
    );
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
