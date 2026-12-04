export interface NamedItem {
  id: string;
  name: string;
}

/** Returns a friendly problem with a category or allowance name, or null if it's fine. Names are unique, ignoring case. */
export function validateCategoryName(
  name: string,
  existing: readonly NamedItem[],
  currentId?: string,
  kind: 'category' | 'allowance' = 'category',
): string | null {
  const trimmed = name.trim();
  if (trimmed === '') return 'Please add a name';
  if (trimmed.length > 40) return 'Please use 40 characters or fewer';
  const taken = existing.some(
    (item) => item.id !== currentId && item.name.trim().toLowerCase() === trimmed.toLowerCase(),
  );
  return taken
    ? `There’s already ${kind === 'allowance' ? 'an allowance' : 'a category'} called “${trimmed}”`
    : null;
}
