import { AlertTriangle, CheckCircle2, Info, OctagonAlert } from 'lucide-react';
import { Button } from 'react-aria-components';
import { formatMoney } from '../../functions/formatMoney';
import type { LimitStatus } from '../../functions/getLimitStatus';
import type { LimitSummary } from '../../functions/summarizeLimits';
import { ProgressMeter } from '../ProgressMeter';
import './LimitCard.css';

export interface LimitCardProps {
  summary: LimitSummary;
  /** How close to the limit; ignored when the category has no limit. */
  status: LimitStatus;
  /** Makes the whole card tappable, e.g. to change this paycheck's amount. */
  onPress?: () => void;
  /** Accessible name of the tap action. Defaults to "Change {category} for this paycheck". */
  pressLabel?: string;
  /** Extra line under the name, e.g. "Mini budget · $800.00 planned". */
  note?: string;
}

const STATUS_TEXT: Record<LimitStatus, { label: string; Icon: typeof Info }> = {
  ok: { label: 'On track', Icon: CheckCircle2 },
  info: { label: 'Heads up', Icon: Info },
  caution: { label: 'Getting close', Icon: AlertTriangle },
  danger: { label: 'At limit', Icon: OctagonAlert },
};

/** One category's spending this pay period against its limit, with color, icon, and words. */
export function LimitCard({ summary, status, onPress, pressLabel, note }: LimitCardProps) {
  const { allowanceName, usedCents, limitCents, monthLabel, isDateRange } = summary;
  const title = monthLabel ? `${allowanceName} · ${monthLabel}` : allowanceName;
  const leftWhen = monthLabel && !isDateRange ? ' this month' : '';
  const pressable = onPress ? ' limit-card--pressable' : '';
  const noteLine = note && <span className="limit-card__note">{note}</span>;
  const press = onPress && (
    <Button
      className="limit-card__press"
      aria-label={pressLabel ?? `Change ${allowanceName} for ${monthLabel ?? 'this paycheck'}`}
      onPress={onPress}
    />
  );

  if (limitCents === null) {
    return (
      <li className={`limit-card limit-card--none${pressable}`}>
        {press}
        <span className="limit-card__name">{title}</span>
        <span className="limit-card__amounts">{formatMoney(usedCents)} spent</span>
        {noteLine}
        <span className="limit-card__status">No limit set</span>
      </li>
    );
  }

  const left = limitCents - usedCents;
  const { label, Icon } = STATUS_TEXT[status];
  const percent = limitCents > 0 ? `${Math.round((usedCents / limitCents) * 100)}% · ` : '';
  const valueLabel = `${percent}${formatMoney(usedCents)} of ${formatMoney(limitCents)}`;
  return (
    <li className={`limit-card limit-card--${status}${pressable}`}>
      {press}
      <span className="limit-card__name">{title}</span>
      <span className="limit-card__amounts">{valueLabel}</span>
      {noteLine}
      <ProgressMeter
        label={allowanceName}
        isLabelHidden
        value={usedCents}
        maxValue={limitCents}
        valueLabel={valueLabel}
        status={status}
      />
      <span className="limit-card__status">
        <Icon aria-hidden size={18} />
        {left < 0
          ? `Over by ${formatMoney(-left)}${leftWhen}`
          : `${status === 'ok' ? '' : `${label} · `}${formatMoney(left)} left${leftWhen}`}
      </span>
    </li>
  );
}
