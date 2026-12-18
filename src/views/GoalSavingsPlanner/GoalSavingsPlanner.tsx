import { useState } from 'react';
import { BalanceChart } from '../../components/BalanceChart';
import { ChoiceGroup } from '../../components/ChoiceGroup';
import { MoneyField } from '../../components/MoneyField';
import { formatMoney } from '../../functions/formatMoney';
import { formatLongDate } from '../../functions/formatShortDate';
import { comparePlainDates, type PlainDate } from '../../functions/plainDate';
import {
  amountToReachBy,
  monthsFrom,
  projectSavings,
  type SavingsFrequency,
  type SavingsProjection,
} from '../../functions/projectSavings';
import './GoalSavingsPlanner.css';

export interface GoalSavingsPlannerProps {
  goal: {
    balanceCents: number;
    targetCents: number;
    targetDate: PlainDate | null;
    regularAmountCents: number;
    frequency: SavingsFrequency;
  };
  today: PlainDate;
  payPeriodDays: number;
}

interface Plan {
  id: string;
  name: string;
  amountCents: number;
  frequency: SavingsFrequency;
  projection: SavingsProjection;
}

const FREQUENCY_OPTIONS = [
  { value: 'paycheck', label: 'Each paycheck' },
  { value: 'month', label: 'Each month' },
] as const;

/** The chart has four line styles. */
const MAX_CHART_LINES = 4;

const perText = (frequency: SavingsFrequency) => `each ${frequency}`;

const countDeposits = (count: number, frequency: SavingsFrequency) =>
  `${count} ${frequency === 'month' ? 'month' : 'paycheck'}${count === 1 ? '' : 's'}`;

function describeProjection(plan: Plan): string {
  if (plan.projection.status === 'reached') return 'Goal reached.';
  if (plan.projection.status === 'never') return 'Would take more than 50 years.';
  return `Reach it by ${formatLongDate(plan.projection.reachDate)} · ${countDeposits(plan.projection.depositsLeft, plan.frequency)}`;
}

/**
 * Try regular amounts on a savings goal and compare when each reaches it.
 * A playground only: nothing here is saved or changes the goal.
 */
export function GoalSavingsPlanner({ goal, today, payPeriodDays }: GoalSavingsPlannerProps) {
  const [frequency, setFrequency] = useState<SavingsFrequency>(goal.frequency);
  const [triedCents, setTriedCents] = useState<number | null>(
    goal.regularAmountCents > 0 ? goal.regularAmountCents : null,
  );

  const planFor = (
    id: string,
    name: string,
    amountCents: number,
    planFrequency: SavingsFrequency,
  ): Plan => ({
    id,
    name,
    amountCents,
    frequency: planFrequency,
    projection: projectSavings(goal, amountCents, planFrequency, today, payPeriodDays),
  });

  const plans: Plan[] = [];
  if (goal.regularAmountCents > 0) {
    plans.push(planFor('yours', 'Your amount', goal.regularAmountCents, goal.frequency));
  }
  const tried =
    triedCents !== null && triedCents > 0
      ? planFor('trying', `Trying ${formatMoney(triedCents)}`, triedCents, frequency)
      : null;
  if (
    tried &&
    (tried.amountCents !== goal.regularAmountCents || tried.frequency !== goal.frequency)
  ) {
    plans.push(tried);
  }
  const timed: [string, string, PlainDate | null][] = [
    ['by-date', 'By your target date', goal.targetDate],
    ['within-12', 'Reach it in 12 months', monthsFrom(today, 12)],
    ['within-6', 'Reach it in 6 months', monthsFrom(today, 6)],
  ];
  for (const [id, name, by] of timed) {
    if (!by) continue;
    const amountCents = amountToReachBy(goal, by, frequency, today, payPeriodDays);
    if (amountCents !== null) plans.push(planFor(id, name, amountCents, frequency));
  }

  const charted = plans
    .flatMap((plan) =>
      plan.projection.status === 'saving'
        ? [{ id: plan.id, name: plan.name, points: plan.projection.points }]
        : [],
    )
    .slice(0, MAX_CHART_LINES);
  const chartEnd = charted
    .map((line) => line.points.at(-1)?.date ?? today)
    .reduce((latest, date) => (comparePlainDates(date, latest) > 0 ? date : latest), today);
  const chartLabel = [
    `Savings over time, toward a goal of ${formatMoney(goal.targetCents)}.`,
    ...plans.map(
      (plan) =>
        `${plan.name}, ${formatMoney(plan.amountCents)} ${perText(plan.frequency)}: ${describeProjection(plan)}`,
    ),
  ].join(' ');

  return (
    <div className="goal-savings-planner">
      <section className="goal-savings-planner__section" aria-labelledby="savings-chart-heading">
        <h2 id="savings-chart-heading">Savings over time</h2>
        <BalanceChart
          label={chartLabel}
          series={charted}
          endDate={chartEnd}
          goalCents={goal.targetCents}
        />
        <ChoiceGroup
          label="How often"
          options={FREQUENCY_OPTIONS}
          value={frequency}
          onChange={setFrequency}
        />
        <MoneyField
          label="Try an amount"
          description="Just for trying out. Nothing is saved or moved."
          valueCents={triedCents}
          onChange={setTriedCents}
        />
        <p className="visually-hidden" role="status">
          {tried ? `${tried.name} ${perText(tried.frequency)}: ${describeProjection(tried)}` : ''}
        </p>
      </section>

      <section className="goal-savings-planner__section" aria-labelledby="savings-plans-heading">
        <h2 id="savings-plans-heading">Compare plans</h2>
        <ul className="goal-savings-planner__plans" aria-label="Savings plans">
          {plans.map((plan) => (
            <li key={plan.id} className="goal-savings-planner__plan">
              <h3 className="goal-savings-planner__plan-name">{plan.name}</h3>
              <span className="goal-savings-planner__amount">
                {formatMoney(plan.amountCents)} {perText(plan.frequency)}
              </span>
              <span
                className={
                  plan.projection.status === 'never'
                    ? 'goal-savings-planner__never'
                    : 'goal-savings-planner__when'
                }
              >
                {describeProjection(plan)}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
