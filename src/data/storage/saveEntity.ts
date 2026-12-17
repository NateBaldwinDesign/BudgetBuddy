import Dexie from 'dexie';
import { ENTITY_SCHEMAS, type EntityInput, type EntityName, type EntityOf } from '../schemas';
import { getCurrentUserEmail } from './currentUser';
import { getDatabase, type BudgetDatabase } from './database';

/** Fired on window after any local change, so sync can run a few seconds later. */
export const LOCAL_CHANGE_EVENT = 'budget-buddy:local-change';

export interface SaveOptions {
  database?: BudgetDatabase;
  userEmail?: string;
  now?: Date;
}

/**
 * The one standard way to change data: validates, saves on this device, and queues the change
 * for the Google Sheet. Repeated edits before a sync keep the original "before" for conflict checks.
 */
export async function saveEntity<Name extends EntityName>(
  entity: Name,
  input: EntityInput<Name>,
  {
    database = getDatabase(),
    userEmail = getCurrentUserEmail(),
    now = new Date(),
  }: SaveOptions = {},
): Promise<EntityOf<Name>> {
  const timestamp = now.toISOString();
  const row = ENTITY_SCHEMAS[entity].parse({
    ...input,
    updatedAt: timestamp,
    updatedBy: userEmail,
  }) as EntityOf<Name>;
  const table = database.entityTable(entity);

  await database.transaction('rw', [table, database.outbox], async () => {
    const previous = (await table.get(row.id)) ?? null;
    const pending = await database.outbox.where({ entity, entityId: row.id }).first();
    if (pending?.seq !== undefined) {
      await database.outbox.update(pending.seq, { after: row, createdAt: timestamp });
    } else {
      await database.outbox.add({
        entity,
        entityId: row.id,
        before: previous,
        after: row,
        createdAt: timestamp,
      });
    }
    await table.put(row);
  });
  const notify = () => {
    if (typeof window !== 'undefined') window.dispatchEvent(new Event(LOCAL_CHANGE_EVENT));
  };
  const outerTransaction = Dexie.currentTransaction;
  if (outerTransaction) outerTransaction.on('complete', notify);
  else notify();
  return row;
}

/** Soft delete: the row stays (marked deleted) so the removal can sync to the sheet. */
export async function removeEntity<Name extends EntityName>(
  entity: Name,
  id: string,
  options: SaveOptions = {},
): Promise<EntityOf<Name> | undefined> {
  const database = options.database ?? getDatabase();
  const existing = await database.entityTable(entity).get(id);
  if (!existing) return undefined;
  return saveEntity(entity, { ...existing, deleted: true } as EntityInput<Name>, {
    ...options,
    database,
  });
}
