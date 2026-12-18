import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BudgetDatabase } from '../storage/database';
import { saveEntity } from '../storage/saveEntity';
import { buildTabSetups } from './createBudgetSpreadsheet';
import { FakeSheetsClient } from './FakeSheetsClient';
import { SheetsAuthError, SheetsTemporaryError } from './SheetsClient';
import { createSyncController } from './syncController';
import { createSyncEngine } from './syncEngine';
import { INITIAL_SYNC_STATE, useSyncStatusStore } from './syncStatusStore';

let database: BudgetDatabase;
let client: FakeSheetsClient;
let reloadStores: ReturnType<typeof vi.fn<() => Promise<void>>>;
let controller: ReturnType<typeof createSyncController>;

beforeEach(async () => {
  database = new BudgetDatabase(`test-${crypto.randomUUID()}`);
  client = new FakeSheetsClient();
  const spreadsheetId = await client.createSpreadsheet('Budget', buildTabSetups());
  reloadStores = vi.fn(() => Promise.resolve());
  useSyncStatusStore.setState(INITIAL_SYNC_STATE);
  controller = createSyncController({
    database,
    getEngine: () => createSyncEngine({ database, client, spreadsheetId }),
    reloadStores,
  });
  await saveEntity(
    'categories',
    { id: 'cat1', name: 'Gas' },
    { database, userEmail: 'nate@example.com' },
  );
});
afterEach(async () => {
  await database.delete();
});

describe('createSyncController', () => {
  it('syncs, clears the waiting count, and refreshes the screens', async () => {
    await controller.runSync();

    expect(useSyncStatusStore.getState()).toMatchObject({
      waitingCount: 0,
      problem: null,
      isSyncing: false,
    });
    expect(useSyncStatusStore.getState().lastSyncedAt).not.toBeNull();
    expect(reloadStores).toHaveBeenCalled();
  });

  it('after the app returns from the background, waits for a new sync before it counts as caught up', async () => {
    await controller.runSync();
    controller.markOutOfDate();
    expect(useSyncStatusStore.getState().needsFreshSync).toBe(true);

    await controller.runSync();

    expect(useSyncStatusStore.getState().needsFreshSync).toBe(false);
  });

  it('a sync that was already running when the app went to the background does not count', async () => {
    reloadStores.mockImplementationOnce(() => {
      controller.markOutOfDate();
      return Promise.resolve();
    });

    await controller.runSync();

    expect(useSyncStatusStore.getState().needsFreshSync).toBe(true);
  });

  it('surfaces summary failures after saving instead of silently presenting a complete summary', async () => {
    const afterSync = vi.fn(() => Promise.reject(new Error('summary failed')));
    const withSummary = createSyncController({
      database,
      getEngine: () => createSyncEngine({ database, client, spreadsheetId: 'missing' }),
      reloadStores,
      afterSync,
    });
    await withSummary.runSync();
    expect(afterSync).not.toHaveBeenCalled();

    const spreadsheetId = await client.createSpreadsheet('Budget', buildTabSetups());
    const working = createSyncController({
      database,
      getEngine: () => createSyncEngine({ database, client, spreadsheetId }),
      reloadStores,
      afterSync,
    });
    await working.runSync();
    expect(afterSync).toHaveBeenCalledTimes(1);
    expect(useSyncStatusStore.getState()).toMatchObject({
      problem: 'other',
      problemMessage: 'summary failed',
    });
  });

  it('does not reconcile or refresh an authoritative summary after invalid source pulls', async () => {
    const spreadsheetId = await client.createSpreadsheet('Budget', buildTabSetups());
    client
      .tab(spreadsheetId, 'Mini Budget Releases')
      .push(['bad', '', 'mini', '2026-12-01', 1, 'Paycheck', 'p', '', 'not-json']);
    const afterSync = vi.fn(() => Promise.resolve());
    const working = createSyncController({
      database,
      getEngine: () => createSyncEngine({ database, client, spreadsheetId }),
      reloadStores,
      afterSync,
    });
    await working.runSync();
    expect(afterSync).not.toHaveBeenCalled();
    expect(useSyncStatusStore.getState().needsAttention.length).toBeGreaterThan(0);
  });

  it('marks the sync as done only after the screens have the new data', async () => {
    let syncedAtWhenReloading: string | null = 'not called';
    reloadStores.mockImplementation(() => {
      syncedAtWhenReloading = useSyncStatusStore.getState().lastSyncedAt;
      return Promise.resolve();
    });
    await controller.runSync();

    expect(syncedAtWhenReloading).toBeNull();
    expect(useSyncStatusStore.getState().lastSyncedAt).not.toBeNull();
  });

  it('keeps changes waiting and reports a temporary problem when Google cannot be reached', async () => {
    client.failNextCall(new SheetsTemporaryError('offline'));
    await controller.runSync();

    expect(useSyncStatusStore.getState()).toMatchObject({ waitingCount: 1, problem: 'temporary' });
  });

  it('asks to sign in again when Google refuses the token', async () => {
    client.failNextCall(new SheetsAuthError('Please sign in to Google again.'));
    await controller.runSync();

    expect(useSyncStatusStore.getState()).toMatchObject({
      problem: 'signIn',
      problemMessage: 'Please sign in to Google again.',
    });
  });

  it('does nothing but count waiting changes when not connected to a sheet yet', async () => {
    const offlineController = createSyncController({
      database,
      getEngine: () => null,
      reloadStores,
    });
    await offlineController.runSync();

    expect(useSyncStatusStore.getState()).toMatchObject({ waitingCount: 1, problem: null });
  });
});
