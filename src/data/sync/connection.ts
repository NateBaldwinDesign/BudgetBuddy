import { getCurrentUserEmail } from '../storage/currentUser';
import { getDatabase } from '../storage/database';
import { useConnectionStore } from '../stores/connectionStore';
import { fillUpcoming } from '../stores/payPeriodActions';
import { loadAllStores } from '../stores/entityStores';
import { buildCurrentSummaryRows } from '../stores/summaryActions';
import { todayPlainDate } from '../../functions/plainDate';
import { createSummaryTabRefresher } from './refreshSummaryTab';
import { createGoogleAuth } from './googleAuth';
import { pickSpreadsheet, shareWithPartner } from './googleDrive';
import { createReconnector } from './reconnectOnTap';
import { createGoogleRequest } from './googleRequest';
import { GoogleSheetsClient } from './GoogleSheetsClient';
import { setUpNewBudget, type NewBudgetDetails } from './setUpNewBudget';
import { createSyncController } from './syncController';
import { createSyncEngine } from './syncEngine';
import { createSyncScheduler } from './syncScheduler';
import { useSyncStatusStore } from './syncStatusStore';

/** The app's real connection to Google, built from the public IDs in .env (see docs/setup-google.md). */
const env = import.meta.env;
export const googleAuth = createGoogleAuth({
  clientId: env.VITE_GOOGLE_CLIENT_ID ?? '',
  allowedEmailHashes: __ALLOWED_EMAIL_HASHES__,
});
export const googleRequest = createGoogleRequest({ getAccessToken: googleAuth.getAccessToken });
export const sheetsClient = new GoogleSheetsClient(googleRequest);

export const spreadsheetUrl = (spreadsheetId: string) =>
  `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`;

function getSyncEngine() {
  const { spreadsheetId } = useConnectionStore.getState();
  if (!spreadsheetId || !googleAuth.isSignedIn()) return null;
  return createSyncEngine({
    database: getDatabase(),
    client: sheetsClient,
    spreadsheetId,
    userEmail: getCurrentUserEmail(),
  });
}

const summaryTab = createSummaryTabRefresher({
  client: sheetsClient,
  getSpreadsheetId: () => useConnectionStore.getState().spreadsheetId,
  buildRows: () => buildCurrentSummaryRows(todayPlainDate()),
});

export const syncController = createSyncController({
  database: getDatabase(),
  getEngine: getSyncEngine,
  reloadStores: loadAllStores,
  afterSync: () => summaryTab.refresh(),
});
export const syncScheduler = createSyncScheduler({
  runSync: syncController.runSync,
  onHidden: syncController.markOutOfDate,
});

export async function signIn(): Promise<void> {
  await googleAuth.signIn();
}

/** Reconnects to Google first if a reload cleared the in-memory token. Call from a tap. */
async function ensureConnected(): Promise<void> {
  if (googleAuth.isSignedIn() && !googleAuth.hasToken()) await googleAuth.reconnect();
}

const reconnector = createReconnector({
  auth: googleAuth,
  syncNow: syncScheduler.syncNow,
  // Show "Saving…" right away instead of "Not connected" until the whole sync finishes.
  onConnected: () => {
    if (useSyncStatusStore.getState().problem === 'signIn')
      useSyncStatusStore.setState({ problem: null, problemMessage: '' });
  },
});

/** Retry / Reconnect button: reconnects to Google first whenever needed (the tap lets Google open its window). */
export const retrySync = reconnector.retry;

/** Call from any tap: quietly reconnects to Google after the app reopens or before the token runs out. */
export const reconnectOnTap = reconnector.onTap;

/** Loads Google's sign-in early so the first tap can reconnect right away. */
export function preloadGoogleSignIn(): void {
  if (googleAuth.isSignedIn()) void googleAuth.preload().catch(() => undefined);
}

export async function startNewBudget(details: NewBudgetDetails): Promise<void> {
  await ensureConnected();
  const spreadsheetId = await setUpNewBudget(details, {
    client: sheetsClient,
    database: getDatabase(),
    userEmail: getCurrentUserEmail(),
  });
  useConnectionStore.getState().setSpreadsheetId(spreadsheetId);
  await loadAllStores();
  await fillUpcoming();
  syncScheduler.syncNow();
}

/** Opens Google's file picker; picking the shared sheet gives this app access to it. */
export async function openSharedBudget(): Promise<boolean> {
  await ensureConnected();
  const picked = await pickSpreadsheet({
    apiKey: env.VITE_GOOGLE_API_KEY ?? '',
    appId: env.VITE_GOOGLE_APP_ID ?? '',
    accessToken: await googleAuth.getAccessToken(),
  });
  if (!picked) return false;
  useConnectionStore.getState().setSpreadsheetId(picked.id);
  await syncController.runSync();
  return true;
}

export async function shareBudget(email: string): Promise<void> {
  await ensureConnected();
  await shareWithPartner(googleRequest, useConnectionStore.getState().spreadsheetId, email);
}

/** Signs out, then removes the budget copy and settings from this device. The spreadsheet itself is untouched. */
export async function signOutAndForget(): Promise<void> {
  await googleAuth.signOut();
  useConnectionStore.getState().setSpreadsheetId(null);
  await getDatabase().delete();
  window.location.reload();
}
