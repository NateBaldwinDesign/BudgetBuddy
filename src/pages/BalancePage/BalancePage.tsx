import { useMemo, useState } from 'react';
import { Link, useLocation } from 'wouter';
import { Checkbox } from '../../components/Checkbox';
import { applyBalanceMoves, suggestBillBalance } from '../../data/stores/balanceActions';
import { formatMoney } from '../../functions/formatMoney';
import { formatShortDate } from '../../functions/formatShortDate';
import { todayPlainDate } from '../../functions/plainDate';
import type { BalanceMove } from '../../functions/suggestBalance';
import { BalanceReview } from '../../views/BalanceReview';
import './BalancePage.css';

/** Suggests how to spread bills across the chosen paychecks, and applies the moves we accept. */
export function BalancePage() {
  const [, navigate] = useLocation();
  const [today] = useState(todayPlainDate);
  const [paychecks] = useState(() => suggestBillBalance(today).before);
  const [chosenIds, setChosenIds] = useState<ReadonlySet<string>>(
    () => new Set(paychecks.map((paycheck) => paycheck.periodId)),
  );
  const suggestion = useMemo(() => suggestBillBalance(today, chosenIds), [today, chosenIds]);
  const [isApplying, setIsApplying] = useState(false);
  const [movedCount, setMovedCount] = useState<number | null>(null);

  const handleApply = async (moves: BalanceMove[]) => {
    setIsApplying(true);
    await applyBalanceMoves(moves);
    setIsApplying(false);
    setMovedCount(moves.length);
  };
  const choose = (periodId: string) => (isSelected: boolean) =>
    setChosenIds((current) => {
      const next = new Set(current);
      if (isSelected) next.add(periodId);
      else next.delete(periodId);
      return next;
    });

  if (movedCount !== null) {
    return (
      <>
        <Link href="/bills">← Bills</Link>
        <h1>Balance my bills</h1>
        <p role="status">
          Moved {movedCount} {movedCount === 1 ? 'bill' : 'bills'}. Their due dates didn’t change.
        </p>
        <Link href="/paycheck">See this paycheck</Link>
      </>
    );
  }

  const canChoose = paychecks.length > 2;
  return (
    <>
      <Link href="/bills">← Bills</Link>
      <h1>Balance my bills</h1>
      <p>
        We look at this paycheck and the next five (about 3 months) and find a way to make their
        bill totals more even.
        {canChoose && ' Uncheck any paychecks you want to leave alone.'}
      </p>
      {canChoose && (
        <fieldset className="balance-page__paychecks">
          <legend className="balance-page__legend">Which paychecks?</legend>
          {paychecks.map((paycheck) => (
            <Checkbox
              key={paycheck.periodId}
              label={`${formatShortDate(paycheck.startDate)} paycheck`}
              description={`${formatMoney(paycheck.totalCents)} in bills`}
              isSelected={chosenIds.has(paycheck.periodId)}
              onChange={choose(paycheck.periodId)}
            />
          ))}
        </fieldset>
      )}
      {chosenIds.size < 2 ? (
        <p className="balance-page__hint">Pick at least 2 paychecks to balance.</p>
      ) : (
        <BalanceReview
          key={[...chosenIds].sort().join()}
          suggestion={suggestion}
          onApply={(moves) => void handleApply(moves)}
          onCancel={() => navigate('/bills')}
          isPending={isApplying}
        />
      )}
    </>
  );
}

export default BalancePage;
