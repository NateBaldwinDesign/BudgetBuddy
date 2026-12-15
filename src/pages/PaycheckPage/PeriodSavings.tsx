import { useState } from 'react';
import { ListRow } from '../../components/ListRow';
import { useGoalSavingsForPeriod } from '../../data/stores/goalSavings';
import {
  goalPaymentId,
  totalGoalSavings,
  type GoalSavingsLine,
} from '../../functions/planGoalSavings';
import { formatMoney } from '../../functions/formatMoney';
import type { PlainDate } from '../../functions/plainDate';
import { SavingsSheet } from '../../views/SavingsSheet';

export interface PeriodSavingsProps {
  periodId: string;
  today: PlainDate;
}

/** Savings goals set aside from this paycheck, checked off like bills once the money is moved. */
export function PeriodSavings({ periodId, today }: PeriodSavingsProps) {
  const lines = useGoalSavingsForPeriod(periodId, today);
  const [editing, setEditing] = useState<GoalSavingsLine | null>(null);
  if (lines.length === 0) return null;
  const total = totalGoalSavings(lines, false);

  return (
    <section className="paycheck-page__section" aria-labelledby="savings-heading">
      <div className="paycheck-page__heading-row">
        <h2 id="savings-heading">Savings</h2>
        <span className="paycheck-page__total">{formatMoney(total)}</span>
      </div>
      <ul className="paycheck-page__list">
        {lines.map((line) => {
          const isSaved = line.isTransferred ?? line.savedCents !== null;
          return (
            <ListRow
              key={line.planId ?? line.goalId}
              title={line.name}
              subtitle={
                line.error ??
                (isSaved
                  ? 'Transferred'
                  : (line.pendingCents ?? line.plannedCents) > 0
                    ? `${formatMoney(line.pendingCents ?? line.plannedCents)} not transferred yet`
                    : 'Recorded transfer retained — review amount')
              }
              end={formatMoney(totalGoalSavings([line], false))}
              isMuted={isSaved}
              onPress={() => setEditing(line)}
            />
          );
        })}
      </ul>
      {editing && (
        <SavingsSheet
          key={editing.planId ?? editing.goalId}
          goalId={editing.goalId}
          periodId={periodId}
          planId={editing.planId ?? goalPaymentId(editing.goalId, periodId)}
          amountCents={editing.plannedCents}
          today={today}
          onClose={() => setEditing(null)}
        />
      )}
    </section>
  );
}
