import { useState } from 'react';
import { Button } from '../../components/Button';
import { Checkbox } from '../../components/Checkbox';
import { EmptyState } from '../../components/EmptyState';
import { PeriodTotalsBars } from '../../components/PeriodTotalsBars';
import { formatMoney } from '../../functions/formatMoney';
import { formatShortDate } from '../../functions/formatShortDate';
import type { BalanceMove, BalanceSuggestion } from '../../functions/suggestBalance';
import './BalanceReview.css';

export interface BalanceReviewProps {
  suggestion: BalanceSuggestion;
  onApply: (moves: BalanceMove[]) => void;
  onCancel: () => void;
  isPending?: boolean;
}

/** Paychecks count as even when the gap between the most and least is within 10% of the most. */
function isEven(totals: BalanceSuggestion['before']): boolean {
  const amounts = totals.map((total) => total.totalCents);
  const most = Math.max(...amounts);
  return most - Math.min(...amounts) <= most * 0.1;
}

/** Shows a suggested way to even out bills across paychecks, and lets us pick which moves to make. */
export function BalanceReview({ suggestion, onApply, onCancel, isPending }: BalanceReviewProps) {
  const { moves, before } = suggestion;
  const [checkedIds, setCheckedIds] = useState<ReadonlySet<string>>(
    () => new Set(moves.map((move) => move.itemId)),
  );
  const startDates = new Map(before.map((total) => [total.periodId, total.startDate]));
  const paycheckDate = (periodId: string) => {
    const startDate = startDates.get(periodId);
    return startDate ? formatShortDate(startDate) : 'another';
  };

  const hasBills = before.length >= 2 && before.some((total) => total.totalCents > 0);
  if (!hasBills) {
    return (
      <EmptyState
        title="Not enough to balance yet"
        message="Add your paycheck and a few bills, and we’ll suggest how to spread them out."
        action={<Button onPress={onCancel}>Back to plan</Button>}
      />
    );
  }

  const chosen = moves.filter((move) => checkedIds.has(move.itemId));
  const chosenIds = new Set(chosen.map((move) => move.itemId));
  const totals = before.map((total) => {
    const movedOut = chosen.filter((move) => move.fromPeriodId === total.periodId);
    const movedIn = chosen.filter((move) => move.toPeriodId === total.periodId);
    const sum = (list: BalanceMove[]) => list.reduce((cents, move) => cents + move.amountCents, 0);
    return {
      periodId: total.periodId,
      startDate: total.startDate,
      beforeCents: total.totalCents,
      afterCents: total.totalCents - sum(movedOut) + sum(movedIn),
    };
  });
  const check = (itemId: string) => (isSelected: boolean) =>
    setCheckedIds((current) => {
      const next = new Set(current);
      if (isSelected) next.add(itemId);
      else next.delete(itemId);
      return next;
    });

  return (
    <div className="balance-review">
      <section className="balance-review__section" aria-labelledby="balance-totals">
        <h2 id="balance-totals">Bills per paycheck</h2>
        <PeriodTotalsBars label="Bills per paycheck" totals={totals} />
      </section>
      {moves.length === 0 && isEven(before) ? (
        <EmptyState
          title="Your bills are already balanced"
          message="Each paycheck carries about the same amount. Nothing to move."
          action={<Button onPress={onCancel}>Back to plan</Button>}
        />
      ) : moves.length === 0 ? (
        <EmptyState
          title="This is as even as we can make it"
          message="Moving any more bills would mean they’re paid late or too far ahead. To allow paying further ahead, go to More → Budget settings → Bill balancing."
          action={<Button onPress={onCancel}>Back to plan</Button>}
        />
      ) : (
        <>
          <section className="balance-review__section" aria-labelledby="balance-moves">
            <h2 id="balance-moves">Suggested changes</h2>
            <p className="balance-review__hint">
              Nothing is ever paid late. Due dates stay the same; only the paycheck changes.
            </p>
            {moves.map((move) => (
              <Checkbox
                key={move.itemId}
                label={`${move.name} · ${formatMoney(move.amountCents)}`}
                description={`${paycheckDate(move.fromPeriodId)} → ${paycheckDate(move.toPeriodId)} paycheck · Due ${formatShortDate(move.dueDate)}, safe to pay until ${formatShortDate(move.payBy)}`}
                isSelected={chosenIds.has(move.itemId)}
                onChange={check(move.itemId)}
              />
            ))}
          </section>
          <div className="balance-review__actions">
            <Button
              variant="primary"
              isFullWidth
              isDisabled={chosen.length === 0 || isPending}
              onPress={() => onApply(chosen)}
            >
              {`Apply ${chosen.length} ${chosen.length === 1 ? 'change' : 'changes'}`}
            </Button>
            <Button variant="quiet" isFullWidth onPress={onCancel}>
              Not now
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
