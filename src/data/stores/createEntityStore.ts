import { create } from 'zustand';
import type { EntityInput, EntityName, EntityOf } from '../schemas';
import { ENTITY_SCHEMAS } from '../schemas/entities';
import { getCurrentUserEmail } from '../storage/currentUser';
import { getDatabase, type BudgetDatabase } from '../storage/database';
import { removeEntity, saveEntity } from '../storage/saveEntity';

export type LoadStatus = 'idle' | 'loading' | 'ready' | 'error';

export interface EntityStoreState<Name extends EntityName> {
  /** Every row on this device, including soft-deleted ones (sync needs them). */
  byId: Record<string, EntityOf<Name>>;
  status: LoadStatus;
  error: string | null;
  load: () => Promise<void>;
  /** Shows the change right away, then saves it (and puts it back if saving fails). */
  save: (input: EntityInput<Name>) => Promise<EntityOf<Name>>;
  remove: (id: string) => Promise<void>;
  /** Rows that aren't deleted. For use outside React; components should use selector hooks. */
  list: () => EntityOf<Name>[];
}

interface StoreDependencies {
  getDatabase?: () => BudgetDatabase;
  getUserEmail?: () => string;
}

export async function readValidatedEntityRows<Name extends EntityName>(
  entity: Name,
  database: BudgetDatabase,
): Promise<EntityOf<Name>[]> {
  const accountingEntity = [
    'allowances',
    'allowanceFundingChanges',
    'purchases',
    'payPeriods',
    'savingsGoals',
    'savingsActivity',
    'savingsPlans',
    'miniBudgetFunding',
    'miniBudgetSavingsLinks',
    'miniBudgetReleases',
  ].includes(entity);
  return (await database.entityTable(entity).toArray()).map((row) => {
    const parsed = ENTITY_SCHEMAS[entity].safeParse(row);
    if (!parsed.success && accountingEntity)
      throw new Error(`Stored ${entity} row "${row.id}" cannot be read: ${parsed.error.message}`);
    return (parsed.success ? parsed.data : row) as EntityOf<Name>;
  });
}

/** Makes a small store for one entity table. Components subscribe to just the rows they use. */
export function createEntityStore<Name extends EntityName>(
  entity: Name,
  {
    getDatabase: database = getDatabase,
    getUserEmail = getCurrentUserEmail,
  }: StoreDependencies = {},
) {
  const saveOptions = () => ({ database: database(), userEmail: getUserEmail() });

  return create<EntityStoreState<Name>>()((set, get) => {
    const putRow = (row: EntityOf<Name>) =>
      set((state) => ({ byId: { ...state.byId, [row.id]: row } }));
    const restoreRow = (id: string, previous: EntityOf<Name> | undefined) =>
      set((state) => ({
        byId: previous
          ? { ...state.byId, [id]: previous }
          : Object.fromEntries(Object.entries(state.byId).filter(([key]) => key !== id)),
      }));

    return {
      byId: {},
      status: 'idle',
      error: null,

      load: async () => {
        if (get().status !== 'ready') set({ status: 'loading', error: null });
        try {
          const rows = await readValidatedEntityRows(entity, database());
          set({
            byId: Object.fromEntries(rows.map((row) => [row.id, row])),
            status: 'ready',
            error: null,
          });
        } catch (error) {
          set({ status: 'error', error: error instanceof Error ? error.message : String(error) });
        }
      },

      save: async (input) => {
        const previous = get().byId[input.id];
        putRow({ ...previous, ...input, updatedBy: getUserEmail() } as EntityOf<Name>);
        try {
          const saved = await saveEntity(entity, input, saveOptions());
          putRow(saved);
          return saved;
        } catch (error) {
          restoreRow(input.id, previous);
          throw error;
        }
      },

      remove: async (id) => {
        const previous = get().byId[id];
        if (!previous) return;
        putRow({ ...previous, deleted: true });
        try {
          const removed = await removeEntity(entity, id, saveOptions());
          if (removed) putRow(removed);
        } catch (error) {
          restoreRow(id, previous);
          throw error;
        }
      },

      list: () => Object.values(get().byId).filter((row) => !row.deleted),
    };
  });
}
