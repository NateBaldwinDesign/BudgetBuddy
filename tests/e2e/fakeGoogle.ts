import type { Page } from '@playwright/test';

/** Stands in for Google sign-in and the Sheets API so tests never touch a real account. */
export async function useFakeGoogle(page: Page, email = 'nate@example.com') {
  await page.route('https://accounts.google.com/gsi/client', (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      body: `window.google = { accounts: { oauth2: {
        initTokenClient: (options) => ({
          requestAccessToken: () => setTimeout(() => options.callback({ access_token: 'fake-token', expires_in: 3600 })),
        }),
        revoke: (token, done) => done(),
      } } };`,
    }),
  );
  await page.route('https://www.googleapis.com/oauth2/v3/userinfo', (route) =>
    route.fulfill({ json: { email } }),
  );
  await page.route('https://sheets.googleapis.com/**', (route) => {
    const request = route.request();
    if (request.method() === 'POST' && request.url().endsWith('/v4/spreadsheets')) {
      return route.fulfill({ json: { spreadsheetId: 'fake-sheet', sheets: [] } });
    }
    if (request.url().includes('fields=sheets.properties.title')) {
      return route.fulfill({ json: { sheets: [] } });
    }
    return route.fulfill({ json: {} });
  });
}

/** Skips first-run setup by pretending this device is already connected to a budget sheet. */
export async function useConnectedBudget(page: Page) {
  await page.addInitScript(() => {
    localStorage.setItem('budget-buddy.user-email', 'nate@example.com');
    localStorage.setItem('budget-buddy.spreadsheet-id', 'fake-sheet');
  });
}
