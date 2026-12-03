import { AlertTriangle, CheckCircle2, Info, OctagonAlert } from 'lucide-react';
import { formatMoney } from '../../functions/formatMoney';
import type { LimitStatus } from '../../functions/getLimitStatus';
import type { LimitSummary } from '../../functions/summarizeLimits';
import { ProgressMeter } from '../ProgressMeter';
import './LimitCard.css';

export interface LimitCardProps {
  summary: LimitSummary;
  /** How close to the limit; ignored when the category has no limit. */
  status: LimitStatus;
}

const STATUS_TEXT: Record<LimitStatus, { label: string; Icon: typeof Info }> = {
  ok: { label: 'On track', Icon: CheckCircle2 },
  info: { label: 'Heads up', Icon: Info },
  caution: { label: 'Getting close', Icon: AlertTriangle },
  danger: { label: 'At limit', Icon: OctagonAlert },
};

/** One category's spending this pay period against its limit, with color, icon, and words. */
export function LimitCard({ summary, status }: LimitCardProps) {
  const { categoryName, usedCents, limitCents } = summary;

  if (limitCents === null) {
    return (
      <li className="limit-card limit-card--none">
        <span className="limit-card__name">{categoryName}</span>
        <span className="limit-card__amounts">{formatMoney(usedCents)} spent</span>
        <span className="limit-card__status">No limit set</span>
      </li>
    );
  }

  const left = limitCents - usedCents;
  const { label, Icon } = STATUS_TEXT[status];
  const valueLabel = `${formatMoney(usedCents)} of ${formatMoney(limitCents)}`;
  return (
    <li className={`limit-card limit-card--${status}`}>
      <span className="limit-card__name">{categoryName}</span>
      <span className="limit-card__amounts">{valueLabel}</span>
      <ProgressMeter
        label={categoryName}
        isLabelHidden
        value={usedCents}
        maxValue={limitCents}
        valueLabel={valueLabel}
        status={status}
      />
      <span className="limit-card__status">
        <Icon aria-hidden size={18} />
        {left < 0
          ? `Over by ${formatMoney(-left)}`
          : `${status === 'ok' ? '' : `${label} · `}${formatMoney(left)} left`}
      </span>
    </li>
  );
}
