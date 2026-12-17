import { AlertTriangle, CheckCircle2, CircleAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import type { Carryover } from '../../functions/calculateCarryovers';
import { formatMoney } from '../../functions/formatMoney';
import type { PeriodTotals } from '../../functions/summarizePeriod';
import { Button } from '../Button';
import './PeriodSummary.css';

export interface PeriodSummaryProps {
  id?: string;
  totals: PeriodTotals;
  /** Hide the status line when another part of the page already shows it. */
  showStatus?: boolean;
  /** "From last paycheck", already counted in the totals. Hidden when not given. */
  carryover?: Carryover;
  /** Opens a way to type the real "From last paycheck" amount. */
  onFixCarryover?: () => void;
  hasTasks?: boolean;
  footer?: ReactNode;
}

const CARRYOVER_LABEL = 'From last paycheck';

function CarryoverNote({ carryover, onFix }: { carryover: Carryover; onFix?: () => void }) {
  return (
    <p className="period-summary__note period-summary__carryover-note">
      {carryover.isCorrected
        ? `You entered this. Our estimate: ${formatMoney(carryover.calculatedCents)}`
        : 'Our estimate'}
      {onFix && (
        <Button variant="quiet" onPress={onFix}>
          Fix amount
        </Button>
      )}
    </p>
  );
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

/** The top card on a pay period: money in, money out, and what's left. */
export function PeriodSummary({
  id,
  totals,
  showStatus = true,
  carryover,
  onFixCarryover,
  hasTasks = false,
  footer,
}: PeriodSummaryProps) {
  const { health, Icon, message } = describeHealth(totals);
  const needsChoice = (totals.accountingIssues?.length ?? 0) > 0;
  type Row = [label: string, cents: number, isTotal?: boolean];
  const rows: Row[] = [['Money in', totals.incomeInCents]];
  if (carryover) rows.push([CARRYOVER_LABEL, totals.carryoverCents]);
  rows.push(['Bills', -totals.billsCents], ['Allowances', -totals.allowancesCents]);
  if (totals.savingsCents > 0) rows.push(['Savings', -totals.savingsCents]);
  if (totals.setAsideCents > 0) rows.push(['Set aside', -totals.setAsideCents]);
  if (totals.overagesCents > 0) rows.push(['Overages', -totals.overagesCents]);
  if ((totals.miniBudgetSpendingCents ?? 0) > 0)
    rows.push(['Mini budget purchases', -(totals.miniBudgetSpendingCents ?? 0)]);
  if (totals.nonBudgetSpendingCents > 0)
    rows.push(['Non-budget spending', -totals.nonBudgetSpendingCents]);
  if (totals.correctionCents !== 0) rows.push(['Balance correction', totals.correctionCents]);
  if ((totals.releasedReserveCents ?? 0) > 0)
    rows.push(['Released reserve', totals.releasedReserveCents ?? 0]);
  rows.push(['Left in paycheck', totals.leftInPaycheckCents, true]);

  return (
    <section
      id={id}
      tabIndex={-1}
      className={`period-summary period-summary--${needsChoice ? 'needs-choice' : health}`}
      aria-label="Pay period summary"
    >
      <h2 className="visually-hidden">Pay period summary</h2>
      <div className="period-summary__hero">
        <span className="period-summary__hero-label">Left in paycheck</span>
        <span className="period-summary__hero-amount">
          {needsChoice ? 'Needs your choice' : formatMoney(totals.leftInPaycheckCents)}
        </span>
      </div>
      {needsChoice && (
        <p role="alert" className="period-summary__note">
          {totals.accountingIssues?.join(' ')}
        </p>
      )}
      {showStatus && !needsChoice && (
        <p className="period-summary__status" role="status">
          <Icon aria-hidden="true" size={20} />
          {health === 'healthy' &&
          (hasTasks ||
            totals.incomeNotReceivedCents > 0 ||
            (totals.savingsNotTransferredCents ?? 0) > 0 ||
            (totals.setAsideNotTransferredCents ?? 0) > 0 ||
            (totals.setAsideUntrackedCents ?? 0) > 0)
            ? 'Plan balances'
            : message}
        </p>
      )}
      <dl className="period-summary__rows">
        {rows.map(([label, cents, isTotal]) => (
          <div
            key={label}
            className={`period-summary__row${isTotal ? ' period-summary__row--total' : ''}`}
          >
            <dt>{label}</dt>
            <dd>{isTotal && needsChoice ? 'Needs your choice' : formatMoney(cents)}</dd>
            {isTotal && totals.payoffCents > 0 && (
              <p className="period-summary__note">
                If debts are paid off: {formatMoney(totals.leftIfPaidOffCents)} (+
                {formatMoney(totals.payoffCents)} back)
              </p>
            )}
            {label === 'Money in' && totals.incomeNotReceivedCents > 0 && (
              <p className="period-summary__note period-summary__note--pending">
                <CircleAlert aria-hidden="true" size={16} />
                Includes {formatMoney(totals.incomeNotReceivedCents)} not received yet
              </p>
            )}
            {label === CARRYOVER_LABEL && carryover && (
              <CarryoverNote carryover={carryover} onFix={onFixCarryover} />
            )}
            {((label === 'Savings' && (totals.savingsNotTransferredCents ?? 0) > 0) ||
              (label === 'Set aside' && (totals.setAsideNotTransferredCents ?? 0) > 0)) && (
              <p className="period-summary__note period-summary__note--pending">
                <CircleAlert aria-hidden="true" size={16} />
                Includes{' '}
                {formatMoney(
                  (label === 'Savings'
                    ? totals.savingsNotTransferredCents
                    : totals.setAsideNotTransferredCents) ?? 0,
                )}{' '}
                not transferred yet
              </p>
            )}
            {label === 'Set aside' && (totals.setAsideUntrackedCents ?? 0) > 0 && (
              <p className="period-summary__note">
                Transfer status needs checking for {formatMoney(totals.setAsideUntrackedCents ?? 0)}
              </p>
            )}
          </div>
        ))}
      </dl>
      <p className="period-summary__note">Based on your plan, not your bank balance.</p>
      {footer}
    </section>
  );
}
