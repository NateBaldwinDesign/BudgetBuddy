import { addMonths } from 'date-fns';
import type { Debt } from '../data/schemas';
import { applyDebtPayment } from './applyDebtPayment';
import { listScheduleDates } from './listScheduleDates';
import { paymentsPerYear } from './paymentsPerYear';
import {
  addDays,
  comparePlainDates,
  fromPlainDate,
  toPlainDate,
  type PlainDate,
} from './plainDate';

export interface BalancePoint {
  date: PlainDate;
  balanceCents: number;
}

export type PayoffProjection =
  | { status: 'paidOff' }
  | { status: 'never'; interestPerPaymentCents: number; points: BalancePoint[] }
  | {
      status: 'paying';
      payoffDate: PlainDate;
      paymentsLeft: number;
      totalInterestCents: number;
      /** Everything paid from today until it's gone: what's left now plus the interest. */
      totalPaidCents: number;
      points: BalancePoint[];
    };

type PayoffDebt = Pick<Debt, 'balanceCents' | 'aprPercent' | 'schedule'>;

/** Looks this far ahead; anything longer is treated as never paid off. */
const MAX_YEARS = 50;
/** How far to draw a balance that never goes down. */
const NEVER_YEARS = 5;

/** The balance after each scheduled payment of `paymentCents`, until it's paid off. */
export function projectPayoff(
  debt: PayoffDebt,
  paymentCents: number,
  today: PlainDate,
): PayoffProjection {
  if (debt.balanceCents <= 0) return { status: 'paidOff' };
  const perYear = paymentsPerYear(debt.schedule);
  const dates = listScheduleDates(debt.schedule, today, addDays(today, MAX_YEARS * 365), null);
  const rate = debt.aprPercent / 100 / perYear;
  const firstInterest = Math.round(debt.balanceCents * rate);
  let balance = debt.balanceCents;
  let totalInterestCents = 0;
  const points: BalancePoint[] = [{ date: today, balanceCents: balance }];

  if (paymentCents <= firstInterest) {
    const neverEnd = addDays(today, NEVER_YEARS * 365);
    for (const date of dates) {
      if (comparePlainDates(date, neverEnd) > 0) break;
      balance = applyDebtPayment(balance, debt.aprPercent, paymentCents, perYear);
      points.push({ date, balanceCents: balance });
    }
    return { status: 'never', interestPerPaymentCents: firstInterest, points };
  }

  for (const [index, date] of dates.entries()) {
    totalInterestCents += Math.round(balance * rate);
    balance = applyDebtPayment(balance, debt.aprPercent, paymentCents, perYear);
    points.push({ date, balanceCents: balance });
    if (balance === 0) {
      return {
        status: 'paying',
        payoffDate: date,
        paymentsLeft: index + 1,
        totalInterestCents,
        totalPaidCents: debt.balanceCents + totalInterestCents,
        points,
      };
    }
  }
  return { status: 'never', interestPerPaymentCents: firstInterest, points };
}

const isPaidBy = (debt: PayoffDebt, paymentCents: number, today: PlainDate, by: PlainDate) => {
  const result = projectPayoff(debt, paymentCents, today);
  return result.status === 'paying' && comparePlainDates(result.payoffDate, by) <= 0;
};

/** The smallest whole-dollar payment that pays the debt off within `months`, or null if there's nothing to pay. */
export function paymentToPayOffWithin(
  debt: PayoffDebt,
  months: number,
  today: PlainDate,
): number | null {
  if (debt.balanceCents <= 0) return null;
  const by = toPlainDate(addMonths(fromPlainDate(today), months));
  const rate = debt.aprPercent / 100 / paymentsPerYear(debt.schedule);
  // One payment this big clears it at the first due date.
  let high = Math.ceil((debt.balanceCents + Math.round(debt.balanceCents * rate)) / 100);
  if (!isPaidBy(debt, high * 100, today, by)) return null;
  let low = 0;
  while (high - low > 1) {
    const middle = Math.floor((low + high) / 2);
    if (isPaidBy(debt, middle * 100, today, by)) high = middle;
    else low = middle;
  }
  return high * 100;
}
