import { useId } from 'react';
import { formatMoney } from '../../functions/formatMoney';
import type { MiniBudgetSummary } from '../../functions/summarizeMiniBudget';
import './MiniBudgetOverview.css';

export interface MiniBudgetOverviewProps {
  summary: MiniBudgetSummary;
  availableCents?: number;
  futureReservedCents?: number;
  issues?: readonly string[];
}

const spentOf = (spentCents: number, plannedCents: number) =>
  `${formatMoney(spentCents)} spent of ${formatMoney(plannedCents)}`;

/** A read-only, at-a-glance view of a mini budget for talking it over. */
export function MiniBudgetOverview({
  summary,
  availableCents = 0,
  futureReservedCents = 0,
  issues = [],
}: MiniBudgetOverviewProps) {
  const id = useId();
  const isOver = (summary.leftToSpendCents ?? 0) < 0;
  const totals: [string, number | null][] = [
    [
      'Spending target',
      summary.targetCents === undefined ? summary.totalCents : summary.targetCents,
    ],
    ['Planned', summary.plannedCents],
    ['Spent in total', summary.spentCents],
    ['Left against target', summary.leftToSpendCents],
    ['Reserved and available', issues.length ? null : availableCents],
    ['Reserved for later', issues.length ? null : futureReservedCents],
  ];

  return (
    <div className="mini-budget-overview">
      <section aria-labelledby={`${id}-totals`}>
        <h3 id={`${id}-totals`} className="mini-budget-overview__heading">
          Totals
        </h3>
        <dl className="mini-budget-overview__totals">
          {totals.map(([label, cents]) => (
            <div
              key={label}
              className={`mini-budget-overview__total${
                label === 'Left against target' && isOver
                  ? ' mini-budget-overview__total--over'
                  : ''
              }`}
            >
              <dt>{label}</dt>
              <dd>
                {cents === null
                  ? label.startsWith('Reserved')
                    ? 'Needs your choice'
                    : 'Not set'
                  : formatMoney(cents)}
              </dd>
            </div>
          ))}
        </dl>
      </section>
      {issues.length > 0 && <p role="status">Needs your choice: {issues.join(' ')}</p>}
      <p className="mini-budget-overview__muted">
        Purchases use eligible reserved money first. Anything else comes out of the purchase’s
        paycheck. Money added later does not repay past purchases.
      </p>

      {summary.groups.length === 0 && (
        <p className="mini-budget-overview__muted">
          Nothing planned yet. Switch to Edit to add groups and lines.
        </p>
      )}

      {summary.groups.map((group) => (
        <section
          key={group.id}
          className="mini-budget-overview__group"
          aria-labelledby={`${id}-${group.id}`}
        >
          <h3 id={`${id}-${group.id}`} className="mini-budget-overview__heading">
            {group.name}
          </h3>
          <p className="mini-budget-overview__muted">
            {spentOf(group.spentCents, group.plannedCents)}
          </p>
          <ul className="mini-budget-overview__lines">
            {group.lines.map((line) => {
              const overCents = line.spentCents - line.plannedCents;
              return (
                <li key={line.id} className="mini-budget-overview__line">
                  <span>{line.name}</span>
                  <span className="mini-budget-overview__amount">
                    {spentOf(line.spentCents, line.plannedCents)}
                    {overCents > 0 && (
                      <strong className="mini-budget-overview__over">
                        {' '}
                        (over by {formatMoney(overCents)})
                      </strong>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      {summary.notPlannedYetSpentCents > 0 && (
        <dl className="mini-budget-overview__totals">
          <div className="mini-budget-overview__total">
            <dt>Not planned yet</dt>
            <dd>{formatMoney(summary.notPlannedYetSpentCents)} spent</dd>
          </div>
        </dl>
      )}
    </div>
  );
}
