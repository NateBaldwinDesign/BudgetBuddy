interface CategoryLike {
  id: string;
  archived: boolean;
  deleted: boolean;
}

/** Active categories that none of `usedIds` (e.g. the categories bills use) includes. */
export function listUnusedCategories<Category extends CategoryLike>(
  categories: readonly Category[],
  usedIds: ReadonlySet<string>,
): Category[] {
  return categories.filter(
    (category) => !category.deleted && !category.archived && !usedIds.has(category.id),
  );
}
