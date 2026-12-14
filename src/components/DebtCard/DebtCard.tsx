import { Link } from 'wouter';
import { CheckCircle2, OctagonAlert, TrendingDown } from 'lucide-react';
import type { Schedule } from '../../data/schemas';
import { describeSchedule } from '../../functions/describeSchedule';
import type { PayoffEstimate } from '../../functions/estimatePayoff';
import { formatMoney } from '../../functions/formatMoney';
import { formatMonthYear } from '../../functions/formatShortDate';
import { Button } from '../Button';
import { ProgressMeter } from '../ProgressMeter';
import './DebtCard.css';

export interface DebtCardProps {
  name: string;
  balanceCents: number;
  aprPercent: number;
  /** Total paid toward this debt so far in Budget Buddy. */
  paidCents: number;
  payoff: PayoffEstimate;
  /** The planned payment, shown with its schedule so similar debts are easy to tell apart. */
  paymentCents?: number;
  schedule?: Schedule;
  onEdit?: () => void;
  /** Where the debt's name links to, such as its payoff page. */
  href?: string;
}

function describePayoff(payoff: PayoffEstimate): string {
  if (payoff.status === 'paidOff') return 'Paid off';
  if (payoff.status === 'never') return 'Never pays off at this payment';
  const count = `${payoff.paymentsLeft} payment${payoff.paymentsLeft === 1 ? '' : 's'}`;
  return `Paid off by ${formatMonthYear(payoff.payoffDate)} · ${count}`;
}

const STATUS_ICON = { paidOff: CheckCircle2, never: OctagonAlert, paying: TrendingDown };

/** One debt: what's left, its interest rate, how far it's paid down, and when it will be paid off. */
export function DebtCard({
  name,
  balanceCents,
  aprPercent,
  paidCents,
  payoff,
  paymentCents,
  schedule,
  onEdit,
  href,
}: DebtCardProps) {
  const total = balanceCents + paidCents;
  const Icon = STATUS_ICON[payoff.status];
  return (
    <li className={`debt-card debt-card--${payoff.status}`}>
      {href ? (
        <Link href={href} className="debt-card__name debt-card__link">
          {name}
        </Link>
      ) : (
        <span className="debt-card__name">{name}</span>
      )}
      {onEdit && (
        <Button variant="quiet" onPress={onEdit} aria-label={`Edit ${name}`}>
          Edit
        </Button>
      )}
      <span className="debt-card__balance">{formatMoney(balanceCents)} left</span>
      <span className="debt-card__rate">{aprPercent}% APR</span>
      {paymentCents !== undefined && (
        <span className="debt-card__payment">
          {formatMoney(paymentCents)} payment
          {schedule && ` · ${describeSchedule(schedule)}`}
        </span>
      )}
      <ProgressMeter
        label={name}
        isLabelHidden
        value={paidCents}
        maxValue={total}
        valueLabel={`${formatMoney(paidCents)} of ${formatMoney(total)} paid`}
        status={payoff.status === 'never' ? 'danger' : 'ok'}
      />
      <span className="debt-card__paid" aria-hidden>
        {formatMoney(paidCents)} of {formatMoney(total)} paid so far
      </span>
      <span className="debt-card__payoff">
        <Icon aria-hidden size={18} />
        {describePayoff(payoff)}
      </span>
    </li>
  );
}
