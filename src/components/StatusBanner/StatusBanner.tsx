import { CheckCircle2, Eye, OctagonAlert } from 'lucide-react';
import { useId, type ReactNode } from 'react';
import type { HealthLevel } from '../../functions/getPeriodHealth';
import './StatusBanner.css';

export interface StatusBannerProps {
  level: HealthLevel;
  reasons: readonly string[];
  /** Replaces the level's usual title. */
  title?: string;
  /** Shown instead of the usual message when there are no reasons. */
  message?: string;
  /** A button for what to do about it. */
  action?: ReactNode;
}

const LEVELS = {
  onTrack: { title: 'On track', Icon: CheckCircle2, modifier: 'on-track' },
  watch: { title: 'Keep an eye on things', Icon: Eye, modifier: 'watch' },
  danger: { title: 'Danger zone', Icon: OctagonAlert, modifier: 'danger' },
} as const;

/** How this pay period is going overall, with the reasons behind it. */
export function StatusBanner({ level, reasons, title, message, action }: StatusBannerProps) {
  const headingId = useId();
  const { Icon, modifier } = LEVELS[level];
  return (
    <section className={`status-banner status-banner--${modifier}`} aria-labelledby={headingId}>
      <h2 id={headingId} className="status-banner__title">
        <Icon aria-hidden="true" size={24} />
        {title ?? LEVELS[level].title}
      </h2>
      {reasons.length === 0 ? (
        <p className="status-banner__text">
          {message ?? 'Bills are covered and spending is within limits.'}
        </p>
      ) : (
        <ul className="status-banner__text">
          {reasons.map((reason) => (
            <li key={reason}>{reason}</li>
          ))}
        </ul>
      )}
      {action && <div className="status-banner__action">{action}</div>}
    </section>
  );
}
