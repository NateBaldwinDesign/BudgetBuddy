import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { getDatabase, type BudgetDatabase } from '../storage/database';
import { ENTITY_NAMES } from '../schemas';
import { saveEntity } from '../storage/saveEntity';
import {
  ENTITY_STORES,
  loadAllStores,
  useAllowancesStore,
  useMiniBudgetFundingStore,
} from './entityStores';

let database: BudgetDatabase;

const stores: {
  setState: (state: { byId?: Record<string, never>; status: 'idle'; error: null }) => void;
  subscribe: (listener: (state: { status: string }) => void) => () => void;
}[] = Object.values(ENTITY_STORES);

beforeEach(async () => {
  database = getDatabase();
  await Promise.all(ENTITY_NAMES.map((entity) => database.entityTable(entity).clear()));
  for (const store of stores) store.setState({ byId: {}, status: 'idle', error: null });
  await saveEntity('allowances', { id: 'food', name: 'Groceries' }, { database });
});

afterEach(async () => {
  await Promise.all(ENTITY_NAMES.map((entity) => database.entityTable(entity).clear()));
  await database.outbox.clear();
});

describe('loadAllStores refresh', () => {
  it('retains first-load loading behavior', async () => {
    const loading = loadAllStores();
    expect(useAllowancesStore.getState().status).toBe('loading');
    await loading;
    expect(useAllowancesStore.getState().status).toBe('ready');
  });

  it('does not replace initialized views with loading while refreshing a valid snapshot', async () => {
    await loadAllStores();
    const statuses: string[] = [];
    const unsubscribes = stores.map((store) =>
      store.subscribe((state) => statuses.push(state.status)),
    );
    await saveEntity('allowances', { id: 'food', name: 'Food' }, { database });
    const loading = loadAllStores();
    expect(useAllowancesStore.getState().status).toBe('ready');
    expect(useMiniBudgetFundingStore.getState().status).toBe('ready');
    expect(useAllowancesStore.getState().byId.food?.name).toBe('Groceries');
    await loading;
    unsubscribes.forEach((unsubscribe) => unsubscribe());
    expect(statuses).not.toContain('loading');
    expect(useAllowancesStore.getState().byId.food?.name).toBe('Food');
  });

  it('rejects an invalid source snapshot without publishing its other refreshed rows as healthy', async () => {
    await loadAllStores();
    await saveEntity('allowances', { id: 'food', name: 'Food' }, { database });
    await database.miniBudgetFunding.put({
      id: 'bad',
      source: 'savings',
      amountCents: 100,
    } as never);
    await expect(loadAllStores()).rejects.toThrow(/bad/);
    expect(useAllowancesStore.getState().byId.food?.name).toBe('Groceries');
    expect(useAllowancesStore.getState().status).toBe('error');
    expect(useMiniBudgetFundingStore.getState().status).toBe('error');
    expect(useMiniBudgetFundingStore.getState().error).toContain('bad');
  });
});
