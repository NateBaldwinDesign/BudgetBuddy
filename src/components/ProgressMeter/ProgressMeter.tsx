import { Label, Meter } from 'react-aria-components';
import type { LimitStatus } from '../../functions/getLimitStatus';
import './ProgressMeter.css';

export interface ProgressMeterProps {
  label: string;
  /** Amount used so far (any unit, e.g. cents). */
  value: number;
  /** The full amount. The bar stops at 100% even when the value goes over. */
  maxValue: number;
  /** Spoken value, e.g. "$75.00 of $400.00". */
  valueLabel: string;
  status: LimitStatus;
  /** Hide the label visually (it is still read aloud). */
  isLabelHidden?: boolean;
}

/** A bar showing how much of an amount is used, colored by status. Built on React Aria Meter. */
export function ProgressMeter({
  label,
  value,
  maxValue,
  valueLabel,
  status,
  isLabelHidden = false,
}: ProgressMeterProps) {
  return (
    <Meter
      className={`progress-meter progress-meter--${status}`}
      value={Math.min(value, maxValue)}
      maxValue={maxValue > 0 ? maxValue : 1}
      valueLabel={valueLabel}
    >
      {({ percentage }) => (
        <>
          <Label className={isLabelHidden ? 'visually-hidden' : 'progress-meter__label'}>
            {label}
          </Label>
          <div className="progress-meter__track">
            <div className="progress-meter__fill" style={{ inlineSize: `${percentage}%` }} />
          </div>
        </>
      )}
    </Meter>
  );
}
