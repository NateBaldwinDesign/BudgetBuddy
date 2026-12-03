import type { ReactNode } from 'react';
import './Badge.css';

export type BadgeTone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';

export interface BadgeProps {
  children: ReactNode;
  /** Color meaning: neutral (default), info, success, warning, or danger. */
  tone?: BadgeTone;
}

/** A small text label for a status, e.g. "Auto-pay" or "Overdue". */
export function Badge({ children, tone = 'neutral' }: BadgeProps) {
  return <span className={`badge badge--${tone}`}>{children}</span>;
}
