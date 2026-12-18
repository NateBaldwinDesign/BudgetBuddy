import type { BudgetDatabase } from '../storage/database';
import { SheetsAuthError, SheetsTemporaryError } from './SheetsClient';
import type { SheetProblem, SyncEngine } from './syncEngine';
import { useSyncStatusStore, type SyncProblem } from './syncStatusStore';
import { reconcileMiniBudgetSavingsAfterValidation } from '../stores/entityStores';

export interface SyncControllerOptions {
  database: BudgetDatabase;
  /** Returns null while signed out or before a spreadsheet is chosen. */
  getEngine: () => SyncEngine | null;
  reloadStores: () => Promise<void>;
  /** Extra work after a validated sync (e.g. the summary tab). Failures are shown without undoing saved data. */
  afterSync?: () => Promise<void>;
}

function classifyProblem(error: unknown): SyncProblem {
  if (error instanceof SheetsAuthError) return 'signIn';
  if (error instanceof SheetsTemporaryError) return 'temporary';
  return 'other';
}

/** Runs one sync and keeps the status pill (saved / saving / offline / error / conflict) up to date. */
export function createSyncController({
  database,
  getEngine,
  reloadStores,
  afterSync,
}: SyncControllerOptions) {
  const setState = useSyncStatusStore.setState;
  let outOfDateMarks = 0;

  /** The app went to the background: only a sync that starts after this counts as caught up. */
  function markOutOfDate(): void {
    outOfDateMarks += 1;
    setState({ needsFreshSync: true });
  }

  async function refreshCounts(): Promise<void> {
    const [waitingCount, conflicts] = await Promise.all([
      database.outbox.count(),
      database.conflicts.toArray(),
    ]);
    setState({ waitingCount, conflicts, conflictCount: conflicts.length });
  }

  async function runSync(): Promise<void> {
    const engine = getEngine();
    if (!engine || !useSyncStatusStore.getState().isOnline) {
      await refreshCounts();
      return;
    }
    setState({ isSyncing: true });
    const marksAtStart = outOfDateMarks;
    try {
      const result = await engine.sync();
      setState({ needsAttention: result.needsAttention });
      if (result.needsAttention.length > 0)
        throw new Error('Check Sheet needs attention before updating the budget summary.');
      await reloadStores();
      await reconcileMiniBudgetSavingsAfterValidation(database);
      // Set only after reloading: "has synced" tells the app it can safely fill in new periods.
      setState({
        problem: null,
        problemMessage: '',
        needsAttention: result.needsAttention,
        lastSyncedAt: new Date().toISOString(),
        ...(marksAtStart === outOfDateMarks ? { needsFreshSync: false } : {}),
      });
      await afterSync?.();
    } catch (error) {
      const attention = (await database.syncMeta.get('sheetNeedsAttention'))?.value;
      setState({
        ...(Array.isArray(attention) ? { needsAttention: attention as SheetProblem[] } : {}),
        problem: classifyProblem(error),
        problemMessage:
          error instanceof Error ? error.message : 'Something went wrong while saving.',
      });
    } finally {
      setState({ isSyncing: false });
      await refreshCounts();
    }
  }

  return { runSync, refreshCounts, markOutOfDate };
}
