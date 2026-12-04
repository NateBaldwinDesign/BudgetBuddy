interface HasCategory {
  categoryId: string | null;
  deleted: boolean;
}

/** IDs of categories that any bill, debt, payment, or allowance still uses (so they can't be removed). */
export function listUsedCategoryIds(...groups: readonly (readonly HasCategory[])[]): Set<string> {
  const used = new Set<string>();
  for (const rows of groups) {
    for (const row of rows) if (!row.deleted && row.categoryId) used.add(row.categoryId);
  }
  return used;
}
