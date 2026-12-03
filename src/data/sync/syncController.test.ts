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
