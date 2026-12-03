import { getSpreadsheetId, setSpreadsheetId } from '../storage/currentUser';
import { getDatabase } from '../storage/database';
import { loadAllStores } from '../stores/entityStores';
import { createGoogleAuth } from './googleAuth';
import { createGoogleRequest } from './googleRequest';
import { GoogleSheetsClient } from './GoogleSheetsClient';
import { createSyncController } from './syncController';
import { createSyncEngine } from './syncEngine';
import { createSyncScheduler } from './syncScheduler';

/** The app's real connection to Google, built from the public IDs in .env (see docs/setup-google.md). */
export const googleAuth = createGoogleAuth({
  clientId: import.meta.env.VITE_GOOGLE_CLIENT_ID ?? '',
});
export const googleRequest = createGoogleRequest({ getAccessToken: googleAuth.getAccessToken });
export const sheetsClient = new GoogleSheetsClient(googleRequest);

export const spreadsheetUrl = (spreadsheetId: string) =>
  `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`;

function getSyncEngine() {
  const spreadsheetId = getSpreadsheetId();
  if (!spreadsheetId || !googleAuth.isSignedIn()) return null;
  return createSyncEngine({ database: getDatabase(), client: sheetsClient, spreadsheetId });
}

export const syncController = createSyncController({
  database: getDatabase(),
  getEngine: getSyncEngine,
  reloadStores: loadAllStores,
});
export const syncScheduler = createSyncScheduler({ runSync: syncController.runSync });

/** Signs out, then removes the budget copy and settings from this device. The spreadsheet itself is untouched. */
export async function signOutAndForget(): Promise<void> {
  await googleAuth.signOut();
  setSpreadsheetId(null);
  await getDatabase().delete();
  window.location.reload();
}
