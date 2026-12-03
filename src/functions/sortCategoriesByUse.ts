import type { Category, Purchase } from '../data/schemas';

type CategoryFields = Pick<Category, 'id' | 'name' | 'deleted' | 'archived'>;

/** Active categories with the ones used most for purchases first (ties keep their usual order). */
export function sortCategoriesByUse<Row extends CategoryFields>(
  categories: readonly Row[],
  purchases: readonly Pick<Purchase, 'categoryId' | 'deleted'>[],
): Row[] {
  const uses = new Map<string, number>();
  for (const purchase of purchases) {
    if (!purchase.deleted) uses.set(purchase.categoryId, (uses.get(purchase.categoryId) ?? 0) + 1);
  }
  return categories
    .filter((category) => !category.deleted && !category.archived)
    .map((category, index) => ({ category, index }))
    .sort(
      (a, b) =>
        (uses.get(b.category.id) ?? 0) - (uses.get(a.category.id) ?? 0) || a.index - b.index,
    )
    .map(({ category }) => category);
}
