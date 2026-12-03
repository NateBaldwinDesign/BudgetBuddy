import type { Debt } from '../data/schemas';
import { applyDebtPayment } from './applyDebtPayment';
import { listScheduleDates } from './listScheduleDates';
import { paymentsPerYear } from './paymentsPerYear';
import { addDays, type PlainDate } from './plainDate';

export type PayoffEstimate =
  | { status: 'paidOff' }
  | { status: 'never' }
  | { status: 'paying'; payoffDate: PlainDate; paymentsLeft: number; totalInterestCents: number };

/** Looks this far ahead; anything longer is treated as never paid off. */
const MAX_YEARS = 50;

/** When a debt will be paid off with the planned payment on its schedule, and the interest along the way. */
export function estimatePayoff(
  debt: Pick<Debt, 'balanceCents' | 'aprPercent' | 'plannedPaymentCents' | 'schedule'>,
  today: PlainDate,
): PayoffEstimate {
  if (debt.balanceCents <= 0) return { status: 'paidOff' };
  const perYear = paymentsPerYear(debt.schedule);
  const dates = listScheduleDates(debt.schedule, today, addDays(today, MAX_YEARS * 365), null);
  const rate = debt.aprPercent / 100 / perYear;
  let balance = debt.balanceCents;
  let totalInterestCents = 0;
  for (const [index, date] of dates.entries()) {
    const interest = Math.round(balance * rate);
    if (debt.plannedPaymentCents <= interest) return { status: 'never' };
    totalInterestCents += interest;
    balance = applyDebtPayment(balance, debt.aprPercent, debt.plannedPaymentCents, perYear);
    if (balance === 0) {
      return { status: 'paying', payoffDate: date, paymentsLeft: index + 1, totalInterestCents };
    }
  }
  return { status: 'never' };
}
