import { AlertTriangle, CheckCircle2, PiggyBank } from 'lucide-react';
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

function describeHealth({ leftInPaycheckCents }: PeriodTotals) {
  if (leftInPaycheckCents < 0) {
    return {
      health: 'negative',
      Icon: AlertTriangle,
      message: `${formatMoney(-leftInPaycheckCents)} more is going out than coming in.`,
    };
  }
  return { health: 'healthy', Icon: CheckCircle2, message: 'On track' };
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
  type Row = [label: string, cents: number, isTotal?: boolean];
  const rows: Row[] = [
    ['Money in', totals.incomeInCents],
    ['Bills', -totals.billsCents],
    ['Allowances', -totals.allowancesCents],
  ];
  if (totals.overagesCents > 0) rows.push(['Overages', -totals.overagesCents]);
  if (totals.nonBudgetSpendingCents > 0)
    rows.push(['Non-budget spending', -totals.nonBudgetSpendingCents]);
  rows.push(['Left in paycheck', totals.leftInPaycheckCents, true]);

  return (
    <section className={`period-summary period-summary--${health}`} aria-label="Pay period summary">
      <div className="period-summary__hero">
        <span className="period-summary__hero-label">Left in paycheck</span>
        <span className="period-summary__hero-amount">
          {formatMoney(totals.leftInPaycheckCents)}
        </span>
      </div>
      {showStatus && (
        <p className="period-summary__status" role="status">
          <Icon aria-hidden="true" size={20} />
          {message}
        </p>
      )}
      <dl className="period-summary__rows">
        {rows.map(([label, cents, isTotal]) => (
          <div
            key={label}
            className={`period-summary__row${isTotal ? ' period-summary__row--total' : ''}`}
          >
            <dt>{label}</dt>
            <dd>{formatMoney(cents)}</dd>
            {isTotal && totals.payoffCents > 0 && (
              <p className="period-summary__note">
                If debts are paid off: {formatMoney(totals.leftIfPaidOffCents)} (+
                {formatMoney(totals.payoffCents)} back)
              </p>
            )}
            {label === 'Money in' && totals.incomeNotReceivedCents > 0 && (
              <p className="period-summary__note">
                Includes {formatMoney(totals.incomeNotReceivedCents)} not received yet
              </p>
            )}
          </div>
        ))}
      </dl>
      {bankCheck && <BankCheckResult check={bankCheck} />}
    </section>
  );
}
