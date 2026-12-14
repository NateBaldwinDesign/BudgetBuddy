import { useLocation } from 'wouter';
import { ListRow } from '../../components/ListRow';
import { totalSetAside, useMiniBudgetSetAside } from '../../data/stores/miniBudgetSetAside';
import { formatMoney } from '../../functions/formatMoney';

export interface PeriodSetAsideProps {
  periodId: string;
}

/** Money this paycheck puts into mini budgets ("Set aside for Christmas"). Each row opens it. */
export function PeriodSetAside({ periodId }: PeriodSetAsideProps) {
  const [, navigate] = useLocation();
  const lines = useMiniBudgetSetAside(periodId);
  if (lines.length === 0) return null;

  return (
    <section className="paycheck-page__section" aria-labelledby="set-aside-heading">
      <div className="paycheck-page__heading-row">
        <h2 id="set-aside-heading">Set aside</h2>
        <span className="paycheck-page__total">{formatMoney(totalSetAside(lines))}</span>
      </div>
      <ul className="paycheck-page__list">
        {lines.map((line) => (
          <ListRow
            key={line.allowanceId}
            title={`Set aside for ${line.name}`}
            subtitle="Mini budget"
            end={formatMoney(line.cents)}
            onPress={() => navigate(`/allowances/${line.allowanceId}`)}
          />
        ))}
      </ul>
    </section>
  );
}
