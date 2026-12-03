import { Badge } from '../Badge';
import { ListRow } from '../ListRow';
import { PaidToggle } from '../PaidToggle';
import { formatMoney } from '../../functions/formatMoney';
import { formatShortDate } from '../../functions/formatShortDate';
import './BillRow.css';

export interface BillRowProps {
  name: string;
  dueDate: string;
  amountCents: number;
  categoryName?: string;
  isEstimated?: boolean;
  isAutoPay?: boolean;
  isPaid?: boolean;
  isOverdue?: boolean;
  /** Kept in its pay period by a balancing choice, so it isn't moved again unasked. */
  isLocked?: boolean;
  /** Moved to a different date than its schedule gave it. */
  isMoved?: boolean;
  onPress?: () => void;
  /** Shows a round "paid" checkbox at the start of the row. */
  onTogglePaid?: (isPaid: boolean) => void;
}

/** One bill or debt payment in a list: name, due date, status badges, and amount. */
export function BillRow({
  name,
  dueDate,
  amountCents,
  categoryName,
  isEstimated = false,
  isAutoPay = false,
  isPaid = false,
  isOverdue = false,
  isLocked = false,
  isMoved = false,
  onPress,
  onTogglePaid,
}: BillRowProps) {
  const details = [`Due ${formatShortDate(dueDate)}`, categoryName].filter(Boolean).join(' · ');
  const showBadges = isPaid || isOverdue || isAutoPay || isEstimated || isLocked || isMoved;
  return (
    <ListRow
      title={name}
      isMuted={isPaid}
      onPress={onPress}
      start={onTogglePaid && <PaidToggle name={name} isPaid={isPaid} onChange={onTogglePaid} />}
      subtitle={
        <span className="bill-row__details">
          <span>{details}</span>
          {showBadges && (
            <span className="bill-row__badges">
              {isPaid && <Badge tone="success">Paid</Badge>}
              {!isPaid && isOverdue && <Badge tone="danger">Overdue</Badge>}
              {isAutoPay && <Badge>Auto-pay</Badge>}
              {isEstimated && <Badge tone="info">Estimated</Badge>}
              {isMoved ? <Badge>Moved</Badge> : isLocked && <Badge>Locked</Badge>}
            </span>
          )}
        </span>
      }
      end={(isEstimated && !isPaid ? '≈ ' : '') + formatMoney(amountCents)}
    />
  );
}
