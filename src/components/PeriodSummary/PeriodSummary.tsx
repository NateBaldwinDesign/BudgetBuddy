import { AlertTriangle, CheckCircle2, CircleAlert } from 'lucide-react';
import { formatMoney } from '../../functions/formatMoney';
import type { PeriodTotals } from '../../functions/summarizePeriod';
import './PeriodSummary.css';

export interface PeriodSummaryProps {
  totals: PeriodTotals;
  /** Hide the status line when another part of the page already shows it. */
  showStatus?: boolean;
}

type Health = 'healthy' | 'short' | 'negative';

function describeHealth({ leftAfterBills, freeToSpend }: PeriodTotals) {
  if (leftAfterBills < 0) {
    return {
      health: 'negative' as Health,
      Icon: AlertTriangle,
      message: `Bills are ${formatMoney(-leftAfterBills)} more than the money coming in.`,
    };
  }
  if (freeToSpend < 0) {
    return {
      health: 'short' as Health,
      Icon: CircleAlert,
      message: `Everyday spending is ${formatMoney(-freeToSpend)} more than what’s left.`,
    };
  }
  return { health: 'healthy' as Health, Icon: CheckCircle2, message: 'On track' };
}

/** The top card on a pay period: money in, money out, and what's left. */
export function PeriodSummary({ totals, showStatus = true }: PeriodSummaryProps) {
  const { health, Icon, message } = describeHealth(totals);
  const rows: [string, number][] = [
    ['Money in', totals.incomeIn],
    ['Bills', -totals.billsPlanned],
  ];
  if (totals.plannedExpenses > 0) rows.push(['Planned expenses', -totals.plannedExpenses]);
  const hasLimits = totals.limitsTotal > 0;
  if (hasLimits) rows.push(['Everyday spending', -totals.limitsTotal]);

  return (
    <section className={`period-summary period-summary--${health}`} aria-label="Pay period summary">
      <div className="period-summary__hero">
        <span className="period-summary__hero-label">
          {hasLimits ? 'Free to spend' : 'Left after bills'}
        </span>
        <span className="period-summary__hero-amount">
          {formatMoney(hasLimits ? totals.freeToSpend : totals.leftAfterBills)}
        </span>
      </div>
      {showStatus && (
        <p className="period-summary__status" role="status">
          <Icon aria-hidden="true" size={20} />
          {message}
        </p>
      )}
      <dl className="period-summary__rows">
        {rows.map(([label, cents]) => (
          <div key={label} className="period-summary__row">
            <dt>{label}</dt>
            <dd>{formatMoney(cents)}</dd>
          </div>
        ))}
        {hasLimits && (
          <div className="period-summary__row period-summary__row--total">
            <dt>Left after bills</dt>
            <dd>{formatMoney(totals.leftAfterBills)}</dd>
          </div>
        )}
      </dl>
    </section>
  );
}
