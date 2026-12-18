import { Link } from 'wouter';
import { StatCard } from '../../components/StatCard';
import { useSavingsGoalsStore } from '../../data/stores/entityStores';
import { useSetting } from '../../data/stores/settings';
import { formatMoney } from '../../functions/formatMoney';
import { formatLongDate } from '../../functions/formatShortDate';
import { todayPlainDate } from '../../functions/plainDate';
import { projectGoal } from '../../functions/projectGoal';
import { GoalSavingsPlanner } from '../../views/GoalSavingsPlanner';
import './GoalDetailPage.css';

export interface GoalDetailPageProps {
  params: { id: string };
}

/** One savings goal on its own page: how much is saved, when it'll be reached, and amounts to try. */
export function GoalDetailPage({ params }: GoalDetailPageProps) {
  const status = useSavingsGoalsStore((state) => state.status);
  const goal = useSavingsGoalsStore((state) => state.byId[params.id]);
  const payPeriodDays = Number(useSetting('payPeriodDays')) || 14;
  const backLink = <Link href="/savings">← Savings</Link>;

  if (!goal || goal.deleted) {
    if (status === 'idle' || status === 'loading') {
      return (
        <>
          {backLink}
          <p role="status">Loading…</p>
        </>
      );
    }
    return (
      <>
        {backLink}
        <h1>Goal not found</h1>
        <p>It may have been deleted. Go back to Savings to see the rest.</p>
      </>
    );
  }

  const each = `each ${goal.frequency}`;
  const today = todayPlainDate();
  const projection = projectGoal(goal, today, payPeriodDays);

  return (
    <div className="goal-detail-page">
      {backLink}
      <h1>{goal.name}</h1>
      <div className="goal-detail-page__stats">
        <StatCard label="Saved" value={formatMoney(goal.balanceCents)} />
        {projection.kind === 'saving' && (
          <>
            <StatCard label="Left to go" value={formatMoney(projection.leftCents)} />
          </>
        )}
        {goal.targetCents !== null && (
          <StatCard label="Goal" value={formatMoney(goal.targetCents)} />
        )}
        {projection.kind === 'saving' && (
          <>
            {projection.reachDate && (
              <StatCard
                label="Reach it by"
                value={formatLongDate(projection.reachDate)}
                detail={`at ${formatMoney(goal.regularAmountCents)} ${each}`}
              />
            )}
            {projection.neededCents !== null && goal.targetDate && (
              <StatCard
                label="To hit your date"
                value={formatMoney(projection.neededCents)}
                detail={`${each} to reach it by ${formatLongDate(goal.targetDate)}`}
              />
            )}
          </>
        )}
      </div>
      {projection.kind === 'reached' && <p>Goal reached</p>}
      {projection.kind === 'noTarget' && (
        <p>Add a target on the Savings page to see when you’ll reach it.</p>
      )}
      {projection.kind === 'saving' && projection.isOnPace === true && (
        <p>You’re on pace to reach it in time.</p>
      )}
      {projection.kind === 'saving' && projection.isOnPace === false && (
        <p>
          {goal.regularAmountCents > 0
            ? `${formatMoney(goal.regularAmountCents)} ${each} won’t get there in time.`
            : 'No regular amount is set yet.'}{' '}
          Raise the amount or move the date on the Savings page.
        </p>
      )}
      {projection.kind === 'saving' && goal.targetCents !== null && (
        <GoalSavingsPlanner
          goal={{ ...goal, targetCents: goal.targetCents }}
          today={today}
          payPeriodDays={payPeriodDays}
        />
      )}
    </div>
  );
}

export default GoalDetailPage;
