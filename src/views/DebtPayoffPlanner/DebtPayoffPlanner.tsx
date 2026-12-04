import { useState } from 'react';
import { BalanceChart } from '../../components/BalanceChart';
import { MoneyField } from '../../components/MoneyField';
import type { Debt } from '../../data/schemas';
import { formatMoney } from '../../functions/formatMoney';
import { formatMonthYear } from '../../functions/formatShortDate';
import { comparePlainDates, type PlainDate } from '../../functions/plainDate';
import {
  paymentToPayOffWithin,
  projectPayoff,
  type PayoffProjection,
} from '../../functions/projectPayoff';
import './DebtPayoffPlanner.css';

export interface DebtPayoffPlannerProps {
  debt: Pick<Debt, 'name' | 'balanceCents' | 'aprPercent' | 'plannedPaymentCents' | 'schedule'>;
  today: PlainDate;
}

interface Plan {
  id: string;
  name: string;
  paymentCents: number;
  projection: PayoffProjection;
}

const countPayments = (count: number) => `${count} payment${count === 1 ? '' : 's'}`;

function describeProjection(projection: PayoffProjection, paymentCents: number): string {
  if (projection.status === 'paidOff') return 'Already paid off.';
  if (projection.status === 'never') {
    return `Never pays off: about ${formatMoney(projection.interestPerPaymentCents)} of interest is added each payment, more than the ${formatMoney(paymentCents)} payment.`;
  }
  return `Paid off by ${formatMonthYear(projection.payoffDate)} · ${countPayments(projection.paymentsLeft)} · ${formatMoney(projection.totalInterestCents)} interest`;
}

/** Try payment amounts on a debt and compare when each pays it off and what it costs in total. */
export function DebtPayoffPlanner({ debt, today }: DebtPayoffPlannerProps) {
  const [triedCents, setTriedCents] = useState<number | null>(debt.plannedPaymentCents);

  if (debt.balanceCents <= 0) {
    return <p className="debt-payoff-planner__done">This debt is paid off. Nice work!</p>;
  }

  const planFor = (id: string, name: string, paymentCents: number): Plan => ({
    id,
    name,
    paymentCents,
    projection: projectPayoff(debt, paymentCents, today),
  });
  const plans: Plan[] = [planFor('yours', 'Your payment', debt.plannedPaymentCents)];
  const isTrying = triedCents !== null && triedCents > 0;
  if (isTrying && triedCents !== debt.plannedPaymentCents) {
    plans.push(planFor('trying', `Trying ${formatMoney(triedCents)}`, triedCents));
  }
  for (const months of [12, 6]) {
    const paymentCents = paymentToPayOffWithin(debt, months, today);
    if (paymentCents !== null) {
      plans.push(planFor(`within-${months}`, `Paid off in ${months} months`, paymentCents));
    }
  }

  const tried = isTrying ? projectPayoff(debt, triedCents, today) : null;
  const paying = plans.flatMap((plan) =>
    plan.projection.status === 'paying' ? [plan.projection] : [],
  );
  const maxTotalCents = Math.max(1, ...paying.map((projection) => projection.totalPaidCents));
  const chartEnd = paying
    .map((projection) => projection.payoffDate)
    .reduce((latest, date) => (comparePlainDates(date, latest) > 0 ? date : latest), today);
  const chartSeries = plans.flatMap((plan) =>
    plan.projection.status === 'paidOff'
      ? []
      : [{ id: plan.id, name: plan.name, points: plan.projection.points }],
  );
  const chartLabel = [
    'Balance over time.',
    ...plans.map(
      (plan) => `${plan.name}: ${describeProjection(plan.projection, plan.paymentCents)}`,
    ),
  ].join(' ');

  return (
    <div className="debt-payoff-planner">
      <section className="debt-payoff-planner__section" aria-labelledby="try-payment-heading">
        <h2 id="try-payment-heading">Try a different payment</h2>
        <MoneyField
          label="Try a payment"
          valueCents={triedCents}
          onChange={setTriedCents}
          description="The amount of each payment, on the same schedule. This doesn’t change your saved payment."
        />
        <p className="debt-payoff-planner__result" role="status">
          {tried
            ? describeProjection(tried, triedCents ?? 0)
            : 'Enter a payment to see when it pays off.'}
        </p>
      </section>

      <section className="debt-payoff-planner__section" aria-labelledby="compare-plans-heading">
        <h2 id="compare-plans-heading">Compare plans</h2>
        <ul className="debt-payoff-planner__plans" aria-label="Payoff plans">
          {plans.map((plan) => (
            <li key={plan.id} className="debt-payoff-planner__plan">
              <h3 className="debt-payoff-planner__plan-name">{plan.name}</h3>
              <span className="debt-payoff-planner__payment">
                {formatMoney(plan.paymentCents)} each payment
              </span>
              {plan.projection.status === 'paying' ? (
                <>
                  <span className="debt-payoff-planner__when">
                    Paid off by {formatMonthYear(plan.projection.payoffDate)} ·{' '}
                    {countPayments(plan.projection.paymentsLeft)}
                  </span>
                  <span className="debt-payoff-planner__cost">
                    Total cost {formatMoney(plan.projection.totalPaidCents)} (
                    {formatMoney(plan.projection.totalInterestCents)} interest)
                  </span>
                  <span className="debt-payoff-planner__bar" aria-hidden="true">
                    <span
                      className="debt-payoff-planner__bar-balance"
                      style={{ inlineSize: `${(debt.balanceCents / maxTotalCents) * 100}%` }}
                    />
                    <span
                      className="debt-payoff-planner__bar-interest"
                      style={{
                        inlineSize: `${(plan.projection.totalInterestCents / maxTotalCents) * 100}%`,
                      }}
                    />
                  </span>
                </>
              ) : (
                <span className="debt-payoff-planner__never">
                  Never pays off. The balance keeps growing.
                </span>
              )}
            </li>
          ))}
        </ul>
        {paying.length > 0 && (
          <p className="debt-payoff-planner__key">
            <span className="debt-payoff-planner__key-balance" aria-hidden="true" /> What you owe
            now <span className="debt-payoff-planner__key-interest" aria-hidden="true" /> Interest
          </p>
        )}
      </section>

      {paying.length > 0 && (
        <section className="debt-payoff-planner__section" aria-labelledby="balance-chart-heading">
          <h2 id="balance-chart-heading">Balance over time</h2>
          <BalanceChart label={chartLabel} series={chartSeries} endDate={chartEnd} />
        </section>
      )}
    </div>
  );
}
