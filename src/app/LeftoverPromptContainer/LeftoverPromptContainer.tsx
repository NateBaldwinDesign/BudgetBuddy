import { lazy, Suspense, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { usePayPeriodsStore, useSavingsGoalsStore } from '../../data/stores/entityStores';
import { calculateLeftover, decideLeftover } from '../../data/stores/leftoverActions';
import { listVisible } from '../../data/stores/listPeriods';
import { useSyncStatusStore } from '../../data/sync/syncStatusStore';
import { findPeriodsNeedingDecision } from '../../functions/findPeriodsNeedingDecision';
import { todayPlainDate } from '../../functions/plainDate';
import { usePaycheckTasks } from '../../data/stores/paycheckTasks';
import { requestPeriod } from '../../data/stores/requestedPeriod';

// Loaded only when a paycheck needs a decision, to keep the first download small.
const LeftoverPrompt = lazy(() =>
  import('../../views/LeftoverPrompt/LeftoverPrompt').then((module) => ({
    default: module.LeftoverPrompt,
  })),
);

/**
 * Asks once about each finished pay period's leftover money, oldest first.
 * The choice syncs to the sheet, so whoever answers first answers for both of us.
 */
export function LeftoverPromptContainer() {
  const tasks = usePaycheckTasks(todayPlainDate());
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [skippedIds, setSkippedIds] = useState<ReadonlySet<string>>(new Set());
  const period = usePayPeriodsStore(
    (state) =>
      findPeriodsNeedingDecision(listVisible(state.byId), todayPlainDate()).find(
        (candidate) => !skippedIds.has(candidate.id),
      ) ?? null,
  );
  const goals = useSavingsGoalsStore(useShallow((state) => listVisible(state.byId)));
  const isCaughtUp = useSyncStatusStore(
    (state) => state.lastSyncedAt !== null && !state.needsFreshSync,
  );
  // Wait to catch up from Google (on open and after the background) so a choice made on the other phone arrives first.
  if (!period || !isCaughtUp) return null;
  const skip = () => setSkippedIds((current) => new Set([...current, period.id]));

  return (
    <Suspense fallback={null}>
      <LeftoverPrompt
        key={period.id}
        startDate={period.startDate}
        endDate={period.endDate}
        leftoverCents={calculateLeftover(period.id)}
        goals={goals}
        unfinishedCount={tasks.get(period.id)?.length ?? 0}
        isSaving={isSaving}
        errorMessage={error}
        onReview={() => {
          setSkippedIds(
            new Set(
              findPeriodsNeedingDecision(
                listVisible(usePayPeriodsStore.getState().byId),
                todayPlainDate(),
              ).map((row) => row.id),
            ),
          );
          requestPeriod(period.id, { reviewTasks: true });
          window.location.hash = '/paycheck';
        }}
        onDecide={(decision) => {
          if (isSaving) return;
          setIsSaving(true);
          setError(null);
          void Promise.resolve(decideLeftover(period.id, decision))
            .then(skip)
            .catch((problem: unknown) => {
              setError(
                `Could not close this paycheck. ${problem instanceof Error ? problem.message : String(problem)}`,
              );
            })
            .finally(() => setIsSaving(false));
        }}
        onLater={skip}
      />
    </Suspense>
  );
}
