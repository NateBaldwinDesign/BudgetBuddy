const normalize = (name: string) => name.trim().replace(/\s+/g, ' ').toLowerCase();

/** Matches category names from an old sheet to existing categories (ignoring case and spacing). */
export function mapCategoryNames(
  names: readonly string[],
  categories: readonly { id: string; name: string }[],
): Record<string, string | null> {
  const byName = new Map(categories.map((category) => [normalize(category.name), category.id]));
  return Object.fromEntries(names.map((name) => [name, byName.get(normalize(name)) ?? null]));
}
