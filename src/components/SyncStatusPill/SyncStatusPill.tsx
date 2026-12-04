import { AlertTriangle, Check, CloudOff, HelpCircle, Link2Off, Loader } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Button } from 'react-aria-components';
import './SyncStatusPill.css';

export type SyncStatus = 'saved' | 'saving' | 'offline' | 'error' | 'signIn' | 'conflict';

const STATUS_DETAILS: Record<SyncStatus, { label: string; icon: LucideIcon; tone: string }> = {
  saved: { label: 'Saved', icon: Check, tone: 'success' },
  saving: { label: 'Saving…', icon: Loader, tone: 'neutral' },
  offline: { label: 'Waiting to sync', icon: CloudOff, tone: 'info' },
  error: { label: 'Save failed', icon: AlertTriangle, tone: 'danger' },
  signIn: { label: 'Not connected', icon: Link2Off, tone: 'info' },
  conflict: { label: 'Needs your choice', icon: HelpCircle, tone: 'warning' },
};

export interface SyncStatusPillProps {
  status: SyncStatus;
  onRetry?: () => void;
}

export function SyncStatusPill({ status, onRetry }: SyncStatusPillProps) {
  const { label, icon: Icon, tone } = STATUS_DETAILS[status];
  return (
    <div className={`sync-status-pill sync-status-pill--${tone}`}>
      <span role="status" className="sync-status-pill__label">
        <Icon
          aria-hidden="true"
          size={16}
          className={status === 'saving' ? 'sync-status-pill__spinner' : undefined}
        />
        {label}
      </span>
      {status === 'error' && onRetry && (
        <Button className="sync-status-pill__retry" onPress={onRetry} aria-label="Retry saving">
          Retry
        </Button>
      )}
      {status === 'signIn' && onRetry && (
        <Button
          className="sync-status-pill__retry"
          onPress={onRetry}
          aria-label="Reconnect to Google"
        >
          Reconnect
        </Button>
      )}
    </div>
  );
}
