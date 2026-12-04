import { describe, expect, it } from 'vitest';
import { describeSyncStatus, INITIAL_SYNC_STATE, type SyncState } from './syncStatusStore';

const state = (overrides: Partial<SyncState>): SyncState => ({
  ...INITIAL_SYNC_STATE,
  ...overrides,
});

describe('describeSyncStatus', () => {
  it.each<[Partial<SyncState>, string]>([
    [{}, 'saved'],
    [{ isOnline: false, waitingCount: 2 }, 'offline'],
    [{ isSyncing: true }, 'saving'],
    [{ waitingCount: 1 }, 'saving'],
    [{ problem: 'temporary', waitingCount: 1 }, 'error'],
    [{ problem: 'signIn', waitingCount: 1 }, 'signIn'],
    [{ conflictCount: 1, waitingCount: 1 }, 'conflict'],
    [{ conflictCount: 1, isOnline: false }, 'offline'],
  ])('given %o, shows %s', (overrides, expected) => {
    expect(describeSyncStatus(state(overrides))).toBe(expected);
  });
});
