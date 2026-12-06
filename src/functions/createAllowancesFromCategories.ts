interface CategoryLike {
  id: string;
  name: string;
  archived?: boolean;
  flexible?: boolean;
  deleted?: boolean;
}
interface SpendingRowLike {
  allowanceId: string | null;
  deleted?: boolean;
}

export interface AllowanceFromCategory {
  id: string;
  name: string;
  categoryId: string;
  flexible: boolean;
  archived: boolean;
}

/**
 * Before allowances were their own list, purchases and usual amounts pointed at categories.
 * Each category used that way (or marked flexible) becomes an allowance with the same id and name,
 * tagged with that category. Keeping the id means purchases and limits need no other change, and
 * two devices doing this at once produce identical rows.
 */
export function createAllowancesFromCategories(
  categories: readonly CategoryLike[],
  purchases: readonly SpendingRowLike[],
  limits: readonly SpendingRowLike[],
): AllowanceFromCategory[] {
  const usedIds = new Set(
    [...purchases, ...limits]
      .filter((row) => !row.deleted)
      .flatMap((row) => (row.allowanceId ? [row.allowanceId] : [])),
  );
  return categories
    .filter((category) => !category.deleted && (usedIds.has(category.id) || category.flexible))
    .map((category) => ({
      id: category.id,
      name: category.name,
      categoryId: category.id,
      flexible: category.flexible ?? false,
      archived: category.archived ?? false,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}
