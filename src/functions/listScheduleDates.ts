import {
  addMonths,
  differenceInCalendarDays,
  differenceInCalendarMonths,
  getDaysInMonth,
  lastDayOfMonth,
  startOfMonth,
} from 'date-fns';
import type { Schedule } from '../data/schemas';
import { addDays, fromPlainDate, toPlainDate, type PlainDate } from './plainDate';

const MAX_DATES = 1000;

/** The date in a month for a day number, using the last day when the month is shorter. */
function dayInMonth(month: Date, day: number): PlainDate {
  const safeDay = Math.min(day, getDaysInMonth(month));
  return toPlainDate(new Date(month.getFullYear(), month.getMonth(), safeDay));
}

/** The Nth (1–4) or last (-1) weekday of a month. */
function weekdayInMonth(month: Date, weekday: number, week: number): PlainDate {
  if (week === -1) {
    const last = lastDayOfMonth(month);
    const back = (last.getDay() - weekday + 7) % 7;
    return toPlainDate(new Date(last.getFullYear(), last.getMonth(), last.getDate() - back));
  }
  const first = startOfMonth(month);
  const forward = (weekday - first.getDay() + 7) % 7;
  return toPlainDate(new Date(first.getFullYear(), first.getMonth(), 1 + forward + (week - 1) * 7));
}

/** Calls makeDate for each month from the first month to the last, stepping `everyMonths`. */
function monthlyDates(
  firstMonth: Date,
  lastDate: PlainDate,
  everyMonths: number,
  makeDate: (month: Date) => PlainDate,
): PlainDate[] {
  const dates: PlainDate[] = [];
  for (let step = 0; dates.length < MAX_DATES; step += everyMonths) {
    const month = addMonths(firstMonth, step);
    if (toPlainDate(month) > lastDate) break;
    dates.push(makeDate(month));
  }
  return dates;
}

/** Every date a schedule falls on between fromDate and toDate (inclusive), earliest first. */
export function listScheduleDates(
  schedule: Schedule,
  fromDate: PlainDate,
  toDate: PlainDate,
  endDate: PlainDate | null = null,
): PlainDate[] {
  const lastDate = endDate && endDate < toDate ? endDate : toDate;
  const startDate = schedule.kind === 'once' ? schedule.date : (schedule.startDate ?? fromDate);
  const firstDate = startDate > fromDate ? startDate : fromDate;
  if (firstDate > lastDate) return [];
  const inRange = (date: PlainDate) => date >= firstDate && date <= lastDate;

  switch (schedule.kind) {
    case 'once':
      return inRange(schedule.date) ? [schedule.date] : [];
    case 'interval': {
      const stepDays = schedule.every * (schedule.unit === 'week' ? 7 : 1);
      const gap = differenceInCalendarDays(fromPlainDate(firstDate), fromPlainDate(startDate));
      const dates: PlainDate[] = [];
      let date = addDays(startDate, Math.ceil(gap / stepDays) * stepDays);
      while (date <= lastDate && dates.length < MAX_DATES) {
        dates.push(date);
        date = addDays(date, stepDays);
      }
      return dates;
    }
    case 'monthlyOnDay':
      return monthlyDates(startOfMonth(fromPlainDate(firstDate)), lastDate, 1, (month) =>
        dayInMonth(month, schedule.day),
      ).filter(inRange);
    case 'monthlyOnWeekday':
      return monthlyDates(startOfMonth(fromPlainDate(firstDate)), lastDate, 1, (month) =>
        weekdayInMonth(month, schedule.weekday, schedule.week),
      ).filter(inRange);
    case 'everyFewMonths': {
      const start = fromPlainDate(schedule.startDate);
      const monthsAhead = differenceInCalendarMonths(fromPlainDate(firstDate), start);
      const skip = Math.max(0, Math.floor(monthsAhead / schedule.months) * schedule.months);
      return monthlyDates(
        addMonths(startOfMonth(start), skip),
        lastDate,
        schedule.months,
        (month) => dayInMonth(month, start.getDate()),
      ).filter(inRange);
    }
  }
}
