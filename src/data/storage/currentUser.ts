const CURRENT_USER_KEY = 'budget-buddy.user-email';

/** The signed-in person's email, recorded as "updated by" on changes. Not a secret. */
export function getCurrentUserEmail(): string {
  return localStorage.getItem(CURRENT_USER_KEY) ?? '';
}

export function setCurrentUserEmail(email: string | null): void {
  if (email) localStorage.setItem(CURRENT_USER_KEY, email);
  else localStorage.removeItem(CURRENT_USER_KEY);
}

const SPREADSHEET_ID_KEY = 'budget-buddy.spreadsheet-id';

/** Which Google spreadsheet holds our budget. An ID only; it gives no access by itself. */
export function getSpreadsheetId(): string {
  return localStorage.getItem(SPREADSHEET_ID_KEY) ?? '';
}

export function setSpreadsheetId(spreadsheetId: string | null): void {
  if (spreadsheetId) localStorage.setItem(SPREADSHEET_ID_KEY, spreadsheetId);
  else localStorage.removeItem(SPREADSHEET_ID_KEY);
}
