import { ListRow } from '../../components/ListRow';
import { PaidToggle } from '../../components/PaidToggle';
import { useGoalSavingsForPeriod } from '../../data/stores/goalSavings';
import { markGoalSaved, markGoalUnsaved } from '../../data/stores/savingsActions';
import { formatMoney } from '../../functions/formatMoney';
import type { PlainDate } from '../../functions/plainDate';

export interface PeriodSavingsProps {
  periodId: string;
  today: PlainDate;
}

/** Savings goals set aside from this paycheck, checked off like bills once the money is moved. */
export function PeriodSavings({ periodId, today }: PeriodSavingsProps) {
  const lines = useGoalSavingsForPeriod(periodId);
  if (lines.length === 0) return null;
  const total = lines.reduce((sum, line) => sum + (line.savedCents ?? line.plannedCents), 0);

  return (
    <section className="paycheck-page__section" aria-labelledby="savings-heading">
      <div className="paycheck-page__heading-row">
        <h2 id="savings-heading">Savings</h2>
        <span className="paycheck-page__total">{formatMoney(total)}</span>
      </div>
      <ul className="paycheck-page__list">
        {lines.map((line) => {
          const isSaved = line.savedCents !== null;
          return (
            <ListRow
              key={line.goalId}
              title={line.name}
              subtitle={isSaved ? 'Saved' : 'To save'}
              end={formatMoney(line.savedCents ?? line.plannedCents)}
              isMuted={isSaved}
              start={
                <PaidToggle
                  name={line.name}
                  action="saved"
                  isPaid={isSaved}
                  onChange={(checked) =>
                    void (checked
                      ? markGoalSaved({
                          goalId: line.goalId,
                          periodId,
                          amountCents: line.plannedCents,
                          date: today,
                        })
                      : markGoalUnsaved(line.goalId, periodId))
                  }
                />
              }
            />
          );
        })}
      </ul>
    </section>
  );
}
