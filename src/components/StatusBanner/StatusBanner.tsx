import { CheckCircle2, Eye, OctagonAlert } from 'lucide-react';
import { useId } from 'react';
import type { HealthLevel } from '../../functions/getPeriodHealth';
import './StatusBanner.css';

export interface StatusBannerProps {
  level: HealthLevel;
  reasons: readonly string[];
}

const LEVELS = {
  onTrack: { title: 'On track', Icon: CheckCircle2, modifier: 'on-track' },
  watch: { title: 'Keep an eye on things', Icon: Eye, modifier: 'watch' },
  danger: { title: 'Danger zone', Icon: OctagonAlert, modifier: 'danger' },
} as const;

/** How this pay period is going overall, with the reasons behind it. */
export function StatusBanner({ level, reasons }: StatusBannerProps) {
  const headingId = useId();
  const { title, Icon, modifier } = LEVELS[level];
  return (
    <section className={`status-banner status-banner--${modifier}`} aria-labelledby={headingId}>
      <h2 id={headingId} className="status-banner__title">
        <Icon aria-hidden="true" size={24} />
        {title}
      </h2>
      {reasons.length === 0 ? (
        <p className="status-banner__text">Bills are covered and spending is within limits.</p>
      ) : (
        <ul className="status-banner__text">
          {reasons.map((reason) => (
            <li key={reason}>{reason}</li>
          ))}
        </ul>
      )}
    </section>
  );
}
