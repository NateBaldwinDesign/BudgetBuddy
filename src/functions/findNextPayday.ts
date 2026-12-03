import { differenceInCalendarDays } from 'date-fns';
import { addDays, fromPlainDate, type PlainDate } from './plainDate';

/** The first payday on or after today, counting in steps of `everyDays` from a known payday. */
export function findNextPayday(
  knownPayday: PlainDate,
  today: PlainDate,
  everyDays = 14,
): PlainDate {
  const daysSince = differenceInCalendarDays(fromPlainDate(today), fromPlainDate(knownPayday));
  if (daysSince <= 0) return knownPayday;
  return addDays(knownPayday, Math.ceil(daysSince / everyDays) * everyDays);
}
