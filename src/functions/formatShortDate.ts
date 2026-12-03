import { format } from 'date-fns';
import { fromPlainDate, type PlainDate } from './plainDate';

/** "2026-12-04" → "Dec 4". */
export function formatShortDate(date: PlainDate): string {
  return format(fromPlainDate(date), 'MMM d');
}

/** "Dec 4 – Dec 17", adding the year when the range crosses into a new one. */
export function formatDateRange(startDate: PlainDate, endDate: PlainDate): string {
  if (startDate.slice(0, 4) === endDate.slice(0, 4)) {
    return `${formatShortDate(startDate)} – ${formatShortDate(endDate)}`;
  }
  const withYear = (date: PlainDate) => format(fromPlainDate(date), 'MMM d, yyyy');
  return `${withYear(startDate)} – ${withYear(endDate)}`;
}

/** "2029-03-10" → "Mar 2029". */
export function formatMonthYear(date: PlainDate): string {
  return format(fromPlainDate(date), 'MMM yyyy');
}
