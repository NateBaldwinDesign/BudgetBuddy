import type { Debt } from '../data/schemas';
import type { PlainDate } from './plainDate';
import { projectPayoff } from './projectPayoff';

export type PayoffEstimate =
  | { status: 'paidOff' }
  | { status: 'never' }
  | { status: 'paying'; payoffDate: PlainDate; paymentsLeft: number; totalInterestCents: number };

/** When a debt will be paid off with the planned payment on its schedule, and the interest along the way. */
export function estimatePayoff(
  debt: Pick<Debt, 'balanceCents' | 'aprPercent' | 'plannedPaymentCents' | 'schedule'>,
  today: PlainDate,
): PayoffEstimate {
  const result = projectPayoff(debt, debt.plannedPaymentCents, today);
  if (result.status !== 'paying') return { status: result.status };
  const { payoffDate, paymentsLeft, totalInterestCents } = result;
  return { status: 'paying', payoffDate, paymentsLeft, totalInterestCents };
}
