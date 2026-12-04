import type { ReactNode } from 'react';
import './Badge.css';

export type BadgeTone = 'neutral' | 'secondary' | 'info' | 'success' | 'warning' | 'danger';

export interface BadgeProps {
  children: ReactNode;
  /** Color meaning: neutral (default), secondary (a non-status highlight, e.g. Auto-pay), info, success, warning, or danger. */
  tone?: BadgeTone;
}

/** A small text label for a status, e.g. "Auto-pay" or "Overdue". */
export function Badge({ children, tone = 'neutral' }: BadgeProps) {
  return <span className={`badge badge--${tone}`}>{children}</span>;
}
