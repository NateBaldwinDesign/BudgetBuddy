import type { EntityInput, EntityName } from '../schemas';
import type { ConflictRecord } from '../storage/database';
import { getDatabase } from '../storage/database';
import { saveEntity, type SaveOptions } from '../storage/saveEntity';
import { ENTITY_STORES, reconcileMiniBudgetSavingsAfterValidation } from '../stores/entityStores';

export type ConflictChoice = 'mine' | 'theirs';

/** Settles a "Needs your choice" question. "Theirs" is already saved; "mine" is saved as a new change. */
export async function resolveConflict(
  conflict: ConflictRecord,
  choice: ConflictChoice,
  options: SaveOptions = {},
): Promise<void> {
  const database = options.database ?? getDatabase();
  if (choice === 'mine') {
    const entity: EntityName = conflict.entity;
    const current = await database.entityTable(entity).get(conflict.entityId);
    if (current) {
      await saveEntity(
        entity,
        { ...current, [conflict.field]: conflict.ourValue } as EntityInput<typeof entity>,
        {
          ...options,
          database,
        },
      );
    }
  }
  await database.conflicts.delete(conflict.id);
  if ((await database.conflicts.count()) === 0) {
    const relevant = [
      'allowances',
      'purchases',
      'miniBudgetFunding',
      'miniBudgetSavingsLinks',
      'miniBudgetReleases',
      'savingsGoals',
      'savingsPlans',
      'savingsActivity',
      'payPeriods',
    ];
    await Promise.all(relevant.map((name) => ENTITY_STORES[name as EntityName].getState().load()));
    await reconcileMiniBudgetSavingsAfterValidation(database);
  }
}
