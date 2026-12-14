import { formatDateRange, formatShortDate } from './formatShortDate';
import type { PlainDate } from './plainDate';

/** When a mini budget can be spent from, e.g. "Dec 1 – Dec 24" or "From Dec 1". */
export function describeMiniBudgetWindow(
  startDate: PlainDate | null,
  endDate: PlainDate | null,
): string {
  if (startDate && endDate) return formatDateRange(startDate, endDate);
  if (startDate) return `From ${formatShortDate(startDate)}`;
  if (endDate) return `Until ${formatShortDate(endDate)}`;
  return 'Any time';
}
