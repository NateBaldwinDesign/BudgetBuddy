import { ActionMenu, type ActionMenuItem } from '../ActionMenu';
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
  /** Being paid off from other money this paycheck: greyed out and not counted. */
  isPayoffPlanned?: boolean;
  onPress?: () => void;
  /** Shows a round "paid" checkbox at the start of the row. */
  onTogglePaid?: (isPaid: boolean) => void;
  /** Shows a "more" (⋯) menu at the far right of the row. */
  actions?: readonly ActionMenuItem[];
}

/**
 * One bill or debt payment in a list: name, due date, category, status badges, and amount.
 * Stacked on phones; each detail gets its own column when the row is wide.
 */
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
  isPayoffPlanned = false,
  onPress,
  onTogglePaid,
  actions,
}: BillRowProps) {
  return (
    <ListRow
      className="bill-row"
      title={name}
      isMuted={isPaid || isPayoffPlanned}
      onPress={onPress}
      trailing={
        actions && actions.length > 0 && <ActionMenu label={`More for ${name}`} items={actions} />
      }
      start={onTogglePaid && <PaidToggle name={name} isPaid={isPaid} onChange={onTogglePaid} />}
      subtitle={
        <span className="bill-row__details">
          <span className="bill-row__line">
            <span className="bill-row__due">Due {formatShortDate(dueDate)}</span>
            {categoryName && (
              <span className="bill-row__separator" aria-hidden="true">
                {' · '}
              </span>
            )}
            <span className="bill-row__category">{categoryName}</span>
          </span>
          <span className="bill-row__badges">
            {isPaid && <Badge tone="success">Paid</Badge>}
            {isPayoffPlanned && <Badge>Payoff planned</Badge>}
            {!isPaid && !isPayoffPlanned && isOverdue && <Badge tone="danger">Overdue</Badge>}
            {isAutoPay && <Badge tone="secondary">Auto-pay</Badge>}
            {isEstimated && <Badge tone="info">Estimated</Badge>}
            {isMoved ? <Badge>Moved</Badge> : isLocked && <Badge>Locked</Badge>}
          </span>
        </span>
      }
      end={(isEstimated && !isPaid ? '≈ ' : '') + formatMoney(amountCents)}
    />
  );
}
