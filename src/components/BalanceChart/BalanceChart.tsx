import { formatMoney } from '../../functions/formatMoney';
import { formatMonthYear } from '../../functions/formatShortDate';
import { comparePlainDates, fromPlainDate, type PlainDate } from '../../functions/plainDate';
import type { BalancePoint } from '../../functions/projectPayoff';
import './BalanceChart.css';

export interface BalanceSeries {
  id: string;
  name: string;
  points: readonly BalancePoint[];
}

export interface BalanceChartProps {
  /** Read aloud in place of the picture, so it should sum up what the lines show. */
  label: string;
  /** Up to four lines; each gets its own line style as well as color. */
  series: readonly BalanceSeries[];
  /** The right edge of the chart. Lines that run longer are cut off here. */
  endDate: PlainDate;
  /** Draws a goal line at this amount, e.g. a savings target. */
  goalCents?: number;
}

const dayNumber = (date: PlainDate) => fromPlainDate(date).getTime() / 86_400_000;

/** How a balance changes over time under one or more plans, e.g. paying off a debt or saving toward a goal. */
export function BalanceChart({ label, series, endDate, goalCents }: BalanceChartProps) {
  const shown = series.map((line) => ({
    ...line,
    points: line.points.filter((point) => comparePlainDates(point.date, endDate) <= 0),
  }));
  const allPoints = shown.flatMap((line) => line.points);
  const startDate = allPoints.reduce<PlainDate>(
    (earliest, point) => (comparePlainDates(point.date, earliest) < 0 ? point.date : earliest),
    endDate,
  );
  const maxCents = Math.max(1, goalCents ?? 0, ...allPoints.map((point) => point.balanceCents));
  const start = dayNumber(startDate);
  const span = Math.max(1, dayNumber(endDate) - start);
  const toXy = (point: BalancePoint) =>
    `${((dayNumber(point.date) - start) / span) * 100},${100 - (point.balanceCents / maxCents) * 100}`;

  return (
    <figure className="balance-chart">
      <div className="balance-chart__plot" role="img" aria-label={label}>
        <span className="balance-chart__max">{formatMoney(maxCents)}</span>
        <svg
          className="balance-chart__svg"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <line className="balance-chart__axis" x1="0" y1="100" x2="100" y2="100" />
          {goalCents !== undefined && (
            <line
              className="balance-chart__goal"
              x1="0"
              y1={100 - (goalCents / maxCents) * 100}
              x2="100"
              y2={100 - (goalCents / maxCents) * 100}
            />
          )}
          {shown.map((line, index) => (
            <polyline
              key={line.id}
              className={`balance-chart__line balance-chart__line--${index + 1}`}
              points={line.points.map(toXy).join(' ')}
              vectorEffect="non-scaling-stroke"
            />
          ))}
        </svg>
        <span className="balance-chart__start">{formatMonthYear(startDate)}</span>
        <span className="balance-chart__end">{formatMonthYear(endDate)}</span>
      </div>
      <ul className="balance-chart__legend" aria-label="Lines">
        {shown.map((line, index) => (
          <li key={line.id} className="balance-chart__legend-item">
            <svg className="balance-chart__swatch" viewBox="0 0 24 4" aria-hidden="true">
              <line
                className={`balance-chart__line balance-chart__line--${index + 1}`}
                x1="0"
                y1="2"
                x2="24"
                y2="2"
              />
            </svg>
            {line.name}
          </li>
        ))}
        {goalCents !== undefined && (
          <li className="balance-chart__legend-item">
            <svg className="balance-chart__swatch" viewBox="0 0 24 4" aria-hidden="true">
              <line className="balance-chart__goal" x1="0" y1="2" x2="24" y2="2" />
            </svg>
            Goal {formatMoney(goalCents)}
          </li>
        )}
      </ul>
    </figure>
  );
}
