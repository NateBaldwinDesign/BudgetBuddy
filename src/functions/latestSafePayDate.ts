import { addDays, type PlainDate } from './plainDate';

/** The last day a bill can be paid without a late fee: its due date plus its grace days. */
export function latestSafePayDate(dueDate: PlainDate, graceDays: number): PlainDate {
  return addDays(dueDate, graceDays);
}
