import { loadScript } from '../../functions/loadScript';
import type { GoogleRequest } from './googleRequest';

const DRIVE_API = 'https://www.googleapis.com/drive/v3/files';
const PICKER_SCRIPT = 'https://apis.google.com/js/api.js';
const BUDGET_TITLE = 'Budget Buddy';
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Lets the partner edit our budget spreadsheet (and nothing else in our Drive). */
export async function shareWithPartner(
  request: GoogleRequest,
  spreadsheetId: string,
  email: string,
): Promise<void> {
  const emailAddress = email.trim().toLowerCase();
  if (!EMAIL_PATTERN.test(emailAddress)) throw new Error('Please enter a valid email address.');
  await request(`${DRIVE_API}/${spreadsheetId}/permissions?sendNotificationEmail=true`, {
    method: 'POST',
    body: JSON.stringify({ role: 'writer', type: 'user', emailAddress }),
  });
}

interface PickerResult {
  action: string;
  docs?: { id: string; name: string }[];
}

interface PickerBuilder {
  addView(view: unknown): PickerBuilder;
  setOAuthToken(token: string): PickerBuilder;
  setDeveloperKey(key: string): PickerBuilder;
  setAppId(appId: string): PickerBuilder;
  setTitle(title: string): PickerBuilder;
  enableFeature(feature: string): PickerBuilder;
  setCallback(callback: (data: PickerResult) => void): PickerBuilder;
  build(): { setVisible(visible: boolean): void };
}

/** The small part of the Google Picker we use. */
interface DocsView {
  setOwnedByMe(ownedByMe: boolean): DocsView;
  setQuery(query: string): DocsView;
  setMode(mode: string): DocsView;
}

export interface PickerApi {
  PickerBuilder: new () => PickerBuilder;
  DocsView: new (viewId: unknown) => DocsView;
  DocsViewMode: { LIST: string };
  Feature: { NAV_HIDDEN: string };
  ViewId: { SPREADSHEETS: unknown };
  Action: { PICKED: string; CANCEL: string };
}

declare global {
  interface Window {
    gapi?: { load(name: string, done: () => void): void };
  }
}

async function loadGooglePicker(): Promise<PickerApi> {
  await loadScript(PICKER_SCRIPT);
  await new Promise<void>((resolve) => window.gapi?.load('picker', resolve));
  const picker = (window as unknown as { google?: { picker?: PickerApi } }).google?.picker;
  if (!picker) throw new Error('The Google file picker did not load.');
  return picker;
}

export interface PickSpreadsheetOptions {
  apiKey: string;
  appId: string;
  accessToken: string;
  loadPicker?: () => Promise<PickerApi>;
}

/**
 * Opens Google's file picker so a partner can choose the shared budget. Picking the file is what
 * grants this app access to it under the narrow "drive.file" permission. Only Budget Buddy sheets
 * that someone shared with this person are listed, so there's just one thing to tap.
 */
export async function pickSpreadsheet({
  apiKey,
  appId,
  accessToken,
  loadPicker = loadGooglePicker,
}: PickSpreadsheetOptions): Promise<{ id: string; name: string } | null> {
  const picker = await loadPicker();
  const sharedBudgets = new picker.DocsView(picker.ViewId.SPREADSHEETS)
    .setOwnedByMe(false)
    .setQuery(BUDGET_TITLE)
    .setMode(picker.DocsViewMode.LIST);
  return new Promise((resolve) => {
    new picker.PickerBuilder()
      .addView(sharedBudgets)
      .enableFeature(picker.Feature.NAV_HIDDEN)
      .setTitle('Choose “Budget Buddy”')
      .setOAuthToken(accessToken)
      .setDeveloperKey(apiKey)
      .setAppId(appId)
      .setCallback((data) => {
        if (data.action === picker.Action.PICKED) {
          const doc = data.docs?.[0];
          resolve(doc ? { id: doc.id, name: doc.name } : null);
        } else if (data.action === picker.Action.CANCEL) {
          resolve(null);
        }
      })
      .build()
      .setVisible(true);
  });
}
