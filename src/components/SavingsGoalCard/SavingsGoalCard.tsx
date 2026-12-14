import { Link } from 'wouter';
import { formatMoney } from '../../functions/formatMoney';
import { formatMonthYear } from '../../functions/formatShortDate';
import type { PlainDate } from '../../functions/plainDate';
import { Button } from '../Button';
import { ProgressMeter } from '../ProgressMeter';
import './SavingsGoalCard.css';

export interface SavingsGoalCardProps {
  name: string;
  balanceCents: number;
  targetCents: number | null;
  targetDate: PlainDate | null;
  onMoveMoney?: () => void;
  onEdit?: () => void;
  /** Where the goal's name links to, such as its own page. */
  href?: string;
  /** How much is set aside regularly, e.g. "Saving $200.00 each paycheck". */
  planLabel?: string;
}

function describeTarget(
  balanceCents: number,
  targetCents: number | null,
  targetDate: PlainDate | null,
) {
  if (targetCents === null) return targetDate ? `By ${formatMonthYear(targetDate)}` : 'No target';
  if (balanceCents >= targetCents) return 'Goal reached';
  const toGo = `${formatMoney(targetCents - balanceCents)} to go`;
  return targetDate ? `${toGo} · by ${formatMonthYear(targetDate)}` : toGo;
}

/** One savings goal: what's saved, and how close it is to its target. */
export function SavingsGoalCard({
  name,
  balanceCents,
  targetCents,
  targetDate,
  onMoveMoney,
  onEdit,
  href,
  planLabel,
}: SavingsGoalCardProps) {
  const isReached = targetCents !== null && balanceCents >= targetCents;
  return (
    <li className={`savings-goal-card${isReached ? ' savings-goal-card--reached' : ''}`}>
      {href ? (
        <Link href={href} className="savings-goal-card__name savings-goal-card__link">
          {name}
        </Link>
      ) : (
        <span className="savings-goal-card__name">{name}</span>
      )}
      {onEdit && (
        <Button variant="quiet" onPress={onEdit} aria-label={`Edit ${name}`}>
          Edit
        </Button>
      )}
      <span className="savings-goal-card__balance">{formatMoney(balanceCents)} saved</span>
      {targetCents !== null && (
        <ProgressMeter
          label={name}
          isLabelHidden
          value={Math.max(balanceCents, 0)}
          maxValue={targetCents}
          valueLabel={`${formatMoney(balanceCents)} of ${formatMoney(targetCents)}`}
          status="ok"
        />
      )}
      <span className="savings-goal-card__target">
        {describeTarget(balanceCents, targetCents, targetDate)}
      </span>
      {planLabel && <span className="savings-goal-card__plan">{planLabel}</span>}
      {onMoveMoney && (
        <Button
          variant="secondary"
          onPress={onMoveMoney}
          aria-label={`Add or take out money for ${name}`}
        >
          Add or take out
        </Button>
      )}
    </li>
  );
}
