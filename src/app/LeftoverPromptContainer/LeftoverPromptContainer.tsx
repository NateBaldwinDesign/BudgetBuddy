import { lazy, Suspense, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { usePayPeriodsStore, useSavingsGoalsStore } from '../../data/stores/entityStores';
import { calculateLeftover, decideLeftover } from '../../data/stores/leftoverActions';
import { listVisible } from '../../data/stores/listPeriods';
import { useSyncStatusStore } from '../../data/sync/syncStatusStore';
import { findPeriodsNeedingDecision } from '../../functions/findPeriodsNeedingDecision';
import { todayPlainDate } from '../../functions/plainDate';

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
  const [skippedIds, setSkippedIds] = useState<ReadonlySet<string>>(new Set());
  const period = usePayPeriodsStore(
    (state) =>
      findPeriodsNeedingDecision(listVisible(state.byId), todayPlainDate()).find(
        (candidate) => !skippedIds.has(candidate.id),
      ) ?? null,
  );
  const goals = useSavingsGoalsStore(useShallow((state) => listVisible(state.byId)));
  const hasSynced = useSyncStatusStore((state) => state.lastSyncedAt !== null);
  // Wait for the first sync so a choice made on the other phone arrives first.
  if (!period || !hasSynced) return null;
  const skip = () => setSkippedIds((current) => new Set([...current, period.id]));

  return (
    <Suspense fallback={null}>
      <LeftoverPrompt
        key={period.id}
        startDate={period.startDate}
        endDate={period.endDate}
        leftoverCents={calculateLeftover(period.id)}
        goals={goals}
        onDecide={(decision) => {
          skip();
          void decideLeftover(period.id, decision);
        }}
        onLater={skip}
      />
    </Suspense>
  );
}
