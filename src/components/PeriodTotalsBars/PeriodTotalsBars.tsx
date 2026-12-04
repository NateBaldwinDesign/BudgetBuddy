import { formatMoney } from '../../functions/formatMoney';
import { formatShortDate } from '../../functions/formatShortDate';
import type { PlainDate } from '../../functions/plainDate';
import './PeriodTotalsBars.css';

export interface PeriodTotalBar {
  periodId: string;
  startDate: PlainDate;
  beforeCents: number;
  afterCents: number;
}

export interface PeriodTotalsBarsProps {
  /** Read aloud as the list name, e.g. "Bills per paycheck". */
  label: string;
  totals: readonly PeriodTotalBar[];
}

const share = (cents: number, maxCents: number) =>
  `${maxCents > 0 ? (cents / maxCents) * 100 : 0}%`;

/** Each paycheck's bill total now and after a change, as simple bars with the amounts written out. */
export function PeriodTotalsBars({ label, totals }: PeriodTotalsBarsProps) {
  const maxCents = Math.max(0, ...totals.flatMap((total) => [total.beforeCents, total.afterCents]));
  return (
    <ul className="period-totals-bars" aria-label={label}>
      {totals.map((total) => {
        const isChanged = total.beforeCents !== total.afterCents;
        return (
          <li key={total.periodId} className="period-totals-bars__row">
            <span className="period-totals-bars__label">
              {formatShortDate(total.startDate)} paycheck
            </span>
            <span className="period-totals-bars__amounts">
              {isChanged
                ? `${formatMoney(total.beforeCents)} now → ${formatMoney(total.afterCents)}`
                : formatMoney(total.afterCents)}
            </span>
            <span className="period-totals-bars__track" aria-hidden="true">
              {isChanged && (
                <span
                  className="period-totals-bars__bar period-totals-bars__bar--before"
                  style={{ inlineSize: share(total.beforeCents, maxCents) }}
                />
              )}
              <span
                className="period-totals-bars__bar period-totals-bars__bar--after"
                style={{ inlineSize: share(total.afterCents, maxCents) }}
              />
            </span>
          </li>
        );
      })}
    </ul>
  );
}
