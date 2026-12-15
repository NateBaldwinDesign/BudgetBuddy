import { useCallback, useEffect, useState } from 'react';
import {
  usePayPeriodsStore,
  useSavingsActivityStore,
  useSavingsGoalsStore,
  useSavingsPlansStore,
} from '../data/stores/entityStores';
import { ensureSavingsPlans } from '../data/stores/savingsActions';
import { useSyncStatusStore } from '../data/sync/syncStatusStore';
import { todayPlainDate } from '../functions/plainDate';

/** Freeze the active paycheck's savings plan even when its Bills tab is never visited. */
export function useSavingsPlanActivation(isOnline: boolean) {
  const periods = usePayPeriodsStore((state) => state.byId);
  const goals = useSavingsGoalsStore((state) => state.byId);
  const periodsStatus = usePayPeriodsStore((state) => state.status);
  const goalsStatus = useSavingsGoalsStore((state) => state.status);
  const activityStatus = useSavingsActivityStore((state) => state.status);
  const plansStatus = useSavingsPlansStore((state) => state.status);
  const lastSyncedAt = useSyncStatusStore((state) => state.lastSyncedAt);
  const today = todayPlainDate();
  const [error, setError] = useState<string | null>(null);
  const ready =
    [periodsStatus, goalsStatus, activityStatus, plansStatus].every(
      (status) => status === 'ready',
    ) &&
    (!isOnline || lastSyncedAt !== null);
  const retry = useCallback(() => {
    if (!ready) return Promise.resolve();
    return ensureSavingsPlans(todayPlainDate())
      .then(() => setError(null))
      .catch((problem: unknown) => {
        setError(
          `Could not prepare savings reservations. ${problem instanceof Error ? problem.message : String(problem)}`,
        );
      });
  }, [ready]);
  useEffect(() => {
    void retry();
    const onFocus = () => {
      void retry();
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') void retry();
    };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [retry, periods, goals, lastSyncedAt, today]);
  return { error, retry };
}
