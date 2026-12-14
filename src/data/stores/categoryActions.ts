import { createId } from '../../functions/createId';
import { listUnusedCategories } from '../../functions/listUnusedCategories';
import { listUsedCategoryIds } from '../../functions/listUsedCategoryIds';
import { useBillsStore, useCategoriesStore } from './entityStores';

const DEBTS_CATEGORY_NAME = 'Debts';

/**
 * The built-in category new debts use, so debts never ask for one. It's made archived so it
 * never shows up when picking a category for a bill.
 */
export async function ensureDebtsCategory(): Promise<string> {
  const store = useCategoriesStore.getState();
  const match = Object.values(store.byId).find(
    (category) => !category.deleted && category.name === DEBTS_CATEGORY_NAME,
  );
  if (match) return match.id;
  const id = createId();
  await store.save({ id, name: DEBTS_CATEGORY_NAME, archived: true });
  return id;
}

/** Archives every category no bill uses (they can be restored). Returns how many. */
export async function archiveUnusedCategories(): Promise<number> {
  const store = useCategoriesStore.getState();
  const unused = listUnusedCategories(
    Object.values(store.byId),
    listUsedCategoryIds(Object.values(useBillsStore.getState().byId)),
  );
  for (const category of unused) await store.save({ ...category, archived: true });
  return unused.length;
}
