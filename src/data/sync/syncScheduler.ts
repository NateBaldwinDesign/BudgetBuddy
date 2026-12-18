import { LOCAL_CHANGE_EVENT } from '../storage/saveEntity';

export interface SyncSchedulerOptions {
  runSync: () => Promise<void>;
  editDelayMs?: number;
  intervalMs?: number;
  /** Called when the app goes to the background, where the other phone's changes can't reach it. */
  onHidden?: () => void;
}

/**
 * Decides when to sync: on open, every minute while the app is visible, on focus,
 * when the connection returns, and a few seconds after an edit. Never overlaps syncs.
 */
export function createSyncScheduler({
  runSync,
  editDelayMs = 3000,
  intervalMs = 60_000,
  onHidden,
}: SyncSchedulerOptions) {
  let isRunning = false;
  let runAgain = false;
  let editTimer: ReturnType<typeof setTimeout> | undefined;

  function syncNow(): void {
    if (isRunning) {
      runAgain = true;
      return;
    }
    isRunning = true;
    void runSync()
      .catch(() => undefined)
      .finally(() => {
        isRunning = false;
        if (runAgain) {
          runAgain = false;
          syncNow();
        }
      });
  }

  function syncSoon(): void {
    clearTimeout(editTimer);
    editTimer = setTimeout(syncNow, editDelayMs);
  }

  const isVisible = () => document.visibilityState !== 'hidden';
  const onVisibilityChange = () => {
    if (isVisible()) syncNow();
    else onHidden?.();
  };

  function start(): () => void {
    window.addEventListener(LOCAL_CHANGE_EVENT, syncSoon);
    window.addEventListener('online', syncNow);
    window.addEventListener('focus', syncNow);
    document.addEventListener('visibilitychange', onVisibilityChange);
    const interval = setInterval(() => {
      if (isVisible()) syncNow();
    }, intervalMs);
    const opening = setTimeout(syncNow, 0);
    return () => {
      clearTimeout(opening);
      clearTimeout(editTimer);
      clearInterval(interval);
      window.removeEventListener(LOCAL_CHANGE_EVENT, syncSoon);
      window.removeEventListener('online', syncNow);
      window.removeEventListener('focus', syncNow);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }

  return { start, syncNow };
}
