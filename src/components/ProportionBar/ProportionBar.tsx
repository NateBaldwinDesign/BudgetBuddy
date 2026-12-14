import { formatMoney } from '../../functions/formatMoney';
import { centsToPercent } from '../../functions/percentOfTotal';
import './ProportionBar.css';

export interface ProportionSegment {
  id: string;
  label: string;
  cents: number;
}

export interface ProportionBarProps {
  /** Read aloud as the legend's name, e.g. "How the money is planned". */
  label: string;
  totalCents: number;
  segments: readonly ProportionSegment[];
}

/**
 * One bar split into parts of a total, with a written legend (amount and share for each part),
 * so nothing depends on color. Shows what's left, or how much the parts go over.
 */
export function ProportionBar({ label, totalCents, segments }: ProportionBarProps) {
  const usedCents = segments.reduce((sum, segment) => sum + segment.cents, 0);
  const leftCents = totalCents - usedCents;
  const scaleCents = Math.max(totalCents, usedCents);
  const width = (cents: number) => `${scaleCents > 0 ? (cents / scaleCents) * 100 : 0}%`;
  const share = (cents: number) =>
    totalCents > 0 ? `${centsToPercent(cents, totalCents)}%` : null;

  return (
    <div className="proportion-bar">
      <div className="proportion-bar__track" aria-hidden="true">
        {segments.map(
          (segment, index) =>
            segment.cents > 0 && (
              <span
                key={segment.id}
                className={`proportion-bar__part proportion-bar__part--${index % 2 === 0 ? 'even' : 'odd'}`}
                style={{ inlineSize: width(segment.cents) }}
              />
            ),
        )}
        {leftCents < 0 && totalCents > 0 && (
          <span className="proportion-bar__limit" style={{ insetInlineStart: width(totalCents) }} />
        )}
      </div>
      <ul className="proportion-bar__legend" aria-label={label}>
        {segments.map((segment, index) => (
          <li key={segment.id} className="proportion-bar__item">
            <span
              className={`proportion-bar__swatch proportion-bar__part--${index % 2 === 0 ? 'even' : 'odd'}`}
              aria-hidden="true"
            />
            <span className="proportion-bar__name">{segment.label}</span>
            <span className="proportion-bar__amount">{formatMoney(segment.cents)}</span>
            {share(segment.cents) && (
              <span className="proportion-bar__share">{share(segment.cents)}</span>
            )}
          </li>
        ))}
        {leftCents > 0 && (
          <li className="proportion-bar__item">
            <span
              className="proportion-bar__swatch proportion-bar__swatch--left"
              aria-hidden="true"
            />
            <span className="proportion-bar__name">Left to plan</span>
            <span className="proportion-bar__amount">{formatMoney(leftCents)}</span>
            <span className="proportion-bar__share">{share(leftCents)}</span>
          </li>
        )}
        {leftCents < 0 && (
          <li className="proportion-bar__item proportion-bar__item--over">
            <span
              className="proportion-bar__swatch proportion-bar__swatch--over"
              aria-hidden="true"
            />
            <span className="proportion-bar__name">Over by</span>
            <span className="proportion-bar__amount">{formatMoney(-leftCents)}</span>
          </li>
        )}
      </ul>
    </div>
  );
}
