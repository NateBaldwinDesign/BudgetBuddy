import { addDays as addDaysToDate, format, isValid, parse } from 'date-fns';

/** A calendar date with no time or time zone, written "YYYY-MM-DD". */
export type PlainDate = string;

const PLAIN_DATE_FORMAT = 'yyyy-MM-dd';
const PLAIN_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** Reads "YYYY-MM-DD" as a local Date at midnight (for date-fns math only; never stored). */
export function fromPlainDate(date: PlainDate): Date {
  return parse(date, PLAIN_DATE_FORMAT, new Date(2000, 0, 1));
}

export function toPlainDate(date: Date): PlainDate {
  return format(date, PLAIN_DATE_FORMAT);
}

export function isPlainDate(value: string): boolean {
  if (!PLAIN_DATE_PATTERN.test(value)) return false;
  const date = fromPlainDate(value);
  return isValid(date) && toPlainDate(date) === value;
}

export function addDays(date: PlainDate, days: number): PlainDate {
  return toPlainDate(addDaysToDate(fromPlainDate(date), days));
}

/** -1 if first is earlier, 1 if later, 0 if the same day. Works because the format sorts as text. */
export function comparePlainDates(first: PlainDate, second: PlainDate): -1 | 0 | 1 {
  if (first === second) return 0;
  return first < second ? -1 : 1;
}

export function todayPlainDate(): PlainDate {
  return toPlainDate(new Date());
}
