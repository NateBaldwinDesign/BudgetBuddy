import type { ReactNode } from 'react';
import { AppNav } from '../../components/AppNav';
import { OfflineBanner } from '../../components/OfflineBanner';
import { SyncStatusPill, type SyncStatus } from '../../components/SyncStatusPill';
import './AppShell.css';

export interface AppShellProps {
  syncStatus: SyncStatus;
  isOnline: boolean;
  onRetrySync?: () => void;
  /** Floating notices such as the update prompt. */
  notice?: ReactNode;
  children: ReactNode;
}

export function AppShell({ syncStatus, isOnline, onRetrySync, notice, children }: AppShellProps) {
  return (
    <div className="app-shell">
      <header className="app-shell__header">
        <span className="app-shell__name">Budget Buddy</span>
        <SyncStatusPill status={syncStatus} onRetry={onRetrySync} />
      </header>
      <div className="app-shell__banner">
        <OfflineBanner isOnline={isOnline} />
      </div>
      <main className="app-shell__main">{children}</main>
      <div className="app-shell__nav">
        <AppNav />
      </div>
      {notice && <div className="app-shell__notice">{notice}</div>}
    </div>
  );
}
