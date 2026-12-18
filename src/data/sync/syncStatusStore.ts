import { create } from 'zustand';
import type { SyncStatus } from '../../components/SyncStatusPill';
import type { ConflictRecord } from '../storage/database';
import type { SheetProblem } from './syncEngine';

export type SyncProblem = 'temporary' | 'signIn' | 'other';

export interface SyncState {
  isOnline: boolean;
  isSyncing: boolean;
  waitingCount: number;
  conflictCount: number;
  conflicts: ConflictRecord[];
  needsAttention: SheetProblem[];
  problem: SyncProblem | null;
  problemMessage: string;
  lastSyncedAt: string | null;
  /** True after the app was in the background, until a sync started since then finishes. */
  needsFreshSync: boolean;
}

export const INITIAL_SYNC_STATE: SyncState = {
  isOnline: true,
  isSyncing: false,
  waitingCount: 0,
  conflictCount: 0,
  conflicts: [],
  needsAttention: [],
  problem: null,
  problemMessage: '',
  lastSyncedAt: null,
  needsFreshSync: false,
};

/** The one-word status shown in the header pill. */
export function describeSyncStatus(state: SyncState): SyncStatus {
  if (!state.isOnline) return 'offline';
  if (state.conflictCount > 0) return 'conflict';
  if (state.problem === 'signIn') return 'signIn';
  if (state.problem) return 'error';
  if (state.isSyncing || state.waitingCount > 0) return 'saving';
  return 'saved';
}

export const useSyncStatusStore = create<SyncState>()(() => INITIAL_SYNC_STATE);

export const useSyncStatus = () => useSyncStatusStore(describeSyncStatus);
