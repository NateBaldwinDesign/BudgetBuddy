import type { ImportSummary } from '../data/stores/importActions';

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

/** Turns the import counts into a sentence, e.g. "Added 5 bills and 3 spending limits." */
export function describeImportSummary(summary: ImportSummary): string {
  const parts = [
    summary.bills > 0 && plural(summary.bills, 'bill', 'bills'),
    summary.planned > 0 && plural(summary.planned, 'planned expense', 'planned expenses'),
    summary.limits > 0 &&
      plural(summary.limits, 'everyday spending amount', 'everyday spending amounts'),
    summary.locations > 0 && plural(summary.locations, 'money balance', 'money balances'),
    summary.categories > 0 && plural(summary.categories, 'category', 'categories'),
  ].filter((part): part is string => Boolean(part));
  if (parts.length === 0) return 'Nothing was added.';
  const last = parts.pop();
  return `Added ${parts.length > 0 ? `${parts.join(', ')}, and ${last}` : last}.`;
}
