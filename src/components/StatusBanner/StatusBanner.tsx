import { CheckCircle2, Eye, OctagonAlert, X } from 'lucide-react';
import { useId, type ReactNode } from 'react';
import type { HealthLevel } from '../../functions/getPeriodHealth';
import { IconButton } from '../IconButton';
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
  /** One line: just the title, the action, and the hide button. Reasons and message are not shown. */
  isCompact?: boolean;
  /** Shows an X button that calls this. */
  onDismiss?: () => void;
  /** Name for the X button. */
  dismissLabel?: string;
}

const LEVELS = {
  onTrack: { title: 'On track', Icon: CheckCircle2, modifier: 'on-track' },
  watch: { title: 'Keep an eye on things', Icon: Eye, modifier: 'watch' },
  danger: { title: 'Danger zone', Icon: OctagonAlert, modifier: 'danger' },
} as const;

/** How this pay period is going overall, with the reasons behind it. */
export function StatusBanner({
  level,
  reasons,
  title,
  message,
  action,
  isCompact = false,
  onDismiss,
  dismissLabel = 'Hide',
}: StatusBannerProps) {
  const headingId = useId();
  const { Icon, modifier } = LEVELS[level];
  const dismiss = onDismiss && <IconButton label={dismissLabel} icon={X} onPress={onDismiss} />;
  if (isCompact) {
    return (
      <section
        className={`status-banner status-banner--compact status-banner--${modifier}`}
        aria-labelledby={headingId}
      >
        <h2 id={headingId} className="status-banner__title">
          <Icon aria-hidden="true" size={20} />
          {title ?? LEVELS[level].title}
        </h2>
        {action}
        {dismiss}
      </section>
    );
  }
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
      {dismiss && <div className="status-banner__dismiss">{dismiss}</div>}
    </section>
  );
}
