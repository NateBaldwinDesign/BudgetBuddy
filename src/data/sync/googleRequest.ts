import { SheetsAuthError, SheetsTemporaryError } from './SheetsClient';

export type GetAccessToken = (options?: { forceRenew?: boolean }) => Promise<string>;
export type GoogleRequest = (
  url: string,
  init?: RequestInit,
  options?: { retries?: number },
) => Promise<unknown>;

export interface GoogleRequestOptions {
  getAccessToken: GetAccessToken;
  fetchFn?: typeof fetch;
  sleep?: (milliseconds: number) => Promise<void>;
}

const BASE_DELAY_MS = 1000;
const DEFAULT_RETRIES = 3;
const wait = (milliseconds: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, milliseconds));
const isTemporaryStatus = (status: number) => status === 429 || status >= 500;

/**
 * Calls a Google API with our access token. Renews the token once if it expired,
 * and backs off and retries when Google is busy or briefly unavailable.
 */
export function createGoogleRequest({
  getAccessToken,
  fetchFn = (...args) => fetch(...args),
  sleep = wait,
}: GoogleRequestOptions): GoogleRequest {
  return async function request(url, init = {}, { retries = DEFAULT_RETRIES } = {}) {
    let renewed = false;
    let attempt = 0;
    for (;;) {
      const token = await getAccessToken(renewed ? { forceRenew: true } : undefined);
      const headers = new Headers(init.headers);
      headers.set('Authorization', `Bearer ${token}`);
      if (init.body) headers.set('Content-Type', 'application/json');

      let response: Response;
      try {
        response = await fetchFn(url, { ...init, headers });
      } catch {
        if (attempt >= retries)
          throw new SheetsTemporaryError('Could not reach Google. Check the connection.');
        await sleep(BASE_DELAY_MS * 2 ** attempt);
        attempt += 1;
        continue;
      }

      if (response.ok) {
        const text = await response.text();
        return text ? (JSON.parse(text) as unknown) : {};
      }
      if (response.status === 401 || response.status === 403) {
        if (response.status === 401 && !renewed) {
          renewed = true;
          continue;
        }
        throw new SheetsAuthError('Please sign in to Google again.');
      }
      if (isTemporaryStatus(response.status) && attempt < retries) {
        await sleep(BASE_DELAY_MS * 2 ** attempt);
        attempt += 1;
        continue;
      }
      if (isTemporaryStatus(response.status))
        throw new SheetsTemporaryError('Google is busy. We will try again soon.');
      throw new Error(`Google request failed (${response.status}): ${await response.text()}`);
    }
  };
}
