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
  /** How long to wait for Google before treating the request as a dropped connection. */
  timeoutMs?: number;
}

const BASE_DELAY_MS = 1000;
const DEFAULT_RETRIES = 3;
const DEFAULT_TIMEOUT_MS = 30_000;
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
  timeoutMs = DEFAULT_TIMEOUT_MS,
}: GoogleRequestOptions): GoogleRequest {
  return async function request(url, init = {}, { retries = DEFAULT_RETRIES } = {}) {
    let renewed = false;
    let attempt = 0;
    for (;;) {
      const token = await getAccessToken(renewed ? { forceRenew: true } : undefined);
      const headers = new Headers(init.headers);
      headers.set('Authorization', `Bearer ${token}`);
      if (init.body) headers.set('Content-Type', 'application/json');

      // A request Google never answers would otherwise hold up every later save.
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      let response: Response;
      let text: string | null = null;
      try {
        response = await fetchFn(url, { ...init, headers, signal: controller.signal });
        if (response.ok) text = await response.text();
      } catch {
        if (attempt >= retries)
          throw new SheetsTemporaryError('Could not reach Google. Check the connection.');
        await sleep(BASE_DELAY_MS * 2 ** attempt);
        attempt += 1;
        continue;
      } finally {
        clearTimeout(timer);
      }

      if (text !== null) return text ? (JSON.parse(text) as unknown) : {};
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
