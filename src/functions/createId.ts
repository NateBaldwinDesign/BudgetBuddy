import type { PlainDate } from './plainDate';

/** A short random id (12 lowercase letters/numbers), easy to read in the sheet. */
export function createId(): string {
  return crypto.randomUUID().replace(/-/g, '').slice(0, 12);
}

/** Generated rows get predictable ids, so two phones filling in the future don't make duplicates. */
export function createOccurrenceId(itemId: string, originalDueDate: PlainDate): string {
  return `${itemId}_${originalDueDate}`;
}
