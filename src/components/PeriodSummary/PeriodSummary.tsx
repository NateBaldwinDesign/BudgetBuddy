import { AlertTriangle, CheckCircle2, CircleAlert, PiggyBank } from 'lucide-react';
import type { BankCheck } from '../../functions/checkBank';
import { formatMoney } from '../../functions/formatMoney';
import type { PeriodTotals } from '../../functions/summarizePeriod';
import './PeriodSummary.css';

export interface PeriodSummaryProps {
  totals: PeriodTotals;
  /** Hide the status line when another part of the page already shows it. */
  showStatus?: boolean;
  /** Compares what's in the bank with what this paycheck still needs. */
  bankCheck?: BankCheck | null;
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
      message: `Everyday spending is ${formatMoney(-freeToSpend)} more than what’s left after bills.`,
    };
  }
  return { health: 'healthy' as Health, Icon: CheckCircle2, message: 'On track' };
}

function describeBank(differenceCents: number) {
  if (differenceCents > 0)
    return {
      tone: 'extra',
      Icon: PiggyBank,
      message: `Extra ${formatMoney(differenceCents)} you can budget`,
    };
  if (differenceCents < 0)
    return {
      tone: 'behind',
      Icon: AlertTriangle,
      message: `Behind ${formatMoney(-differenceCents)} — time to catch up`,
    };
  return { tone: 'even', Icon: CheckCircle2, message: 'The bank matches what’s still needed' };
}

function BankCheckResult({ check }: { check: BankCheck }) {
  const { tone, Icon, message } = describeBank(check.differenceCents);
  return (
    <section
      className={`period-summary__bank period-summary__bank--${tone}`}
      aria-label="Bank check"
    >
      <p className="period-summary__bank-result">
        <Icon aria-hidden="true" size={20} />
        {message}
      </p>
      <p className="period-summary__note">
        {formatMoney(check.bankCents)} in the bank − {formatMoney(check.unpaidBillsCents)} unpaid
        bills − {formatMoney(check.allowanceLeftCents)} allowance money left
      </p>
    </section>
  );
}

/** The top card on a pay period: money in, money out, and what's left. */
export function PeriodSummary({ totals, showStatus = true, bankCheck = null }: PeriodSummaryProps) {
  const { health, Icon, message } = describeHealth(totals);
  type Row = [label: string, cents: number, kind?: 'subtotal' | 'total'];
  const rows: Row[] = [
    ['Money in', totals.incomeIn],
    ['Bills', -totals.billsPlanned],
  ];
  if (totals.plannedExpenses > 0) rows.push(['Planned expenses', -totals.plannedExpenses]);
  const hasLimits = totals.limitsTotal > 0 || totals.unassignedSpent > 0 || totals.overspent > 0;
  if (hasLimits) {
    rows.push(['Left after bills', totals.leftAfterBills, 'subtotal']);
    if (totals.limitsTotal > 0) rows.push(['Everyday spending', -totals.limitsTotal]);
    if (totals.overspent > 0) rows.push(['Over allowances', -totals.overspent]);
    if (totals.unassignedSpent > 0) rows.push(['Unassigned expenses', -totals.unassignedSpent]);
    rows.push(['Free to spend', totals.freeToSpend, 'total']);
  }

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
        {rows.map(([label, cents, kind]) => (
          <div
            key={label}
            className={`period-summary__row${kind ? ` period-summary__row--${kind}` : ''}`}
          >
            <dt>{label}</dt>
            <dd>{formatMoney(cents)}</dd>
            {label === 'Money in' && totals.incomeNotReceived > 0 && (
              <p className="period-summary__note">
                Includes {formatMoney(totals.incomeNotReceived)} not received yet
              </p>
            )}
          </div>
        ))}
      </dl>
      {bankCheck && <BankCheckResult check={bankCheck} />}
    </section>
  );
}
