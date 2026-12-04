import type { BudgetDatabase } from '../storage/database';
import { SheetsAuthError, SheetsTemporaryError } from './SheetsClient';
import type { SyncEngine } from './syncEngine';
import { useSyncStatusStore, type SyncProblem } from './syncStatusStore';

export interface SyncControllerOptions {
  database: BudgetDatabase;
  /** Returns null while signed out or before a spreadsheet is chosen. */
  getEngine: () => SyncEngine | null;
  reloadStores: () => Promise<void>;
  /** Extra work after a good sync (e.g. the summary tab). Its failures never block saving. */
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
    try {
      const result = await engine.sync();
      await reloadStores();
      // Set only after reloading: "has synced" tells the app it can safely fill in new periods.
      setState({
        problem: null,
        problemMessage: '',
        needsAttention: result.needsAttention,
        lastSyncedAt: new Date().toISOString(),
      });
      await afterSync?.().catch(() => undefined);
    } catch (error) {
      setState({
        problem: classifyProblem(error),
        problemMessage:
          error instanceof Error ? error.message : 'Something went wrong while saving.',
      });
    } finally {
      setState({ isSyncing: false });
      await refreshCounts();
    }
  }

  return { runSync, refreshCounts };
}
