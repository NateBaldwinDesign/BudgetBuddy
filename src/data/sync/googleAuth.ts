import { isAllowedEmail } from '../../functions/isAllowedEmail';
import { loadScript } from '../../functions/loadScript';
import { getCurrentUserEmail, setCurrentUserEmail } from '../storage/currentUser';
import type { GetAccessToken } from './googleRequest';
import { SheetsAuthError } from './SheetsClient';

export const GOOGLE_SCOPES = 'https://www.googleapis.com/auth/drive.file openid email';
const IDENTITY_SCRIPT = 'https://accounts.google.com/gsi/client';
const USER_INFO_URL = 'https://www.googleapis.com/oauth2/v3/userinfo';
const RENEW_EARLY_MS = 60_000;
/** A tap this close to the token running out renews it, since renewing later without a tap is often blocked. */
const RENEW_ON_TAP_MS = 5 * 60_000;
/** Google sometimes loses track of its window; stop waiting so the next tap can open a new one. */
const WINDOW_TIMEOUT_MS = 2 * 60_000;
const RECONNECT_MESSAGE = 'Tap Reconnect to keep saving to Google.';
const PRIVATE_MESSAGE =
  'This budget is private. Please sign in with one of the Google accounts it was set up for.';

interface TokenResponse {
  access_token?: string;
  expires_in?: number;
  error?: string;
}

/** The small part of Google Identity Services we use. */
export interface GoogleIdentity {
  accounts: {
    oauth2: {
      initTokenClient(options: {
        client_id: string;
        scope: string;
        callback: (response: TokenResponse) => void;
        error_callback?: (error: { type: string }) => void;
      }): { requestAccessToken(request?: { prompt?: string; login_hint?: string }): void };
      revoke(token: string, done: () => void): void;
    };
  };
}

declare global {
  interface Window {
    google?: GoogleIdentity;
  }
}

async function loadGoogleIdentity(): Promise<GoogleIdentity> {
  await loadScript(IDENTITY_SCRIPT);
  if (!window.google) throw new Error('Google sign-in did not load.');
  return window.google;
}

export interface GoogleAuthOptions {
  clientId: string;
  loadIdentity?: () => Promise<GoogleIdentity>;
  fetchFn?: typeof fetch;
  now?: () => number;
  /** SHA-256 codes of the Google accounts allowed in. Empty allows anyone. */
  allowedEmailHashes?: readonly string[];
}

/**
 * Google sign-in for a static site. The access token lives in memory only (never saved to the
 * device) and lasts about an hour; it is renewed quietly while the person is signed in to Google.
 * After a reload the token is gone, so one tap (`reconnect`) gets a new one.
 */
export function createGoogleAuth({
  clientId,
  loadIdentity = loadGoogleIdentity,
  fetchFn = (...args) => fetch(...args),
  now = () => Date.now(),
  allowedEmailHashes = [],
}: GoogleAuthOptions) {
  let token: { value: string; expiresAt: number } | null = null;
  let tokenRequest: ((prompt: string) => Promise<string>) | null = null;
  let requesterLoading: Promise<(prompt: string) => Promise<string>> | null = null;

  function getRequester(): Promise<(prompt: string) => Promise<string>> {
    if (tokenRequest) return Promise.resolve(tokenRequest);
    requesterLoading ??= createRequester().catch((error: unknown) => {
      requesterLoading = null;
      throw error;
    });
    return requesterLoading;
  }

  async function createRequester(): Promise<(prompt: string) => Promise<string>> {
    const identity = await loadIdentity();
    let settle: { resolve: (value: string) => void; reject: (error: Error) => void } | null = null;
    let pending: Promise<string> | null = null;
    const client = identity.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: GOOGLE_SCOPES,
      callback: (response) => {
        if (!response.access_token || response.error) {
          settle?.reject(new SheetsAuthError('Google sign-in was not completed.'));
          return;
        }
        token = {
          value: response.access_token,
          expiresAt: now() + (response.expires_in ?? 3600) * 1000,
        };
        settle?.resolve(response.access_token);
      },
      error_callback: () => settle?.reject(new SheetsAuthError('Please sign in to Google again.')),
    });
    // Only one Google window at a time; a second request while one is open shares its answer.
    tokenRequest = (prompt) => {
      if (pending) return pending;
      let timer: ReturnType<typeof setTimeout> | undefined;
      const request = new Promise<string>((resolve, reject) => {
        settle = { resolve, reject };
        timer = setTimeout(
          () => reject(new SheetsAuthError('Google sign-in was not completed.')),
          WINDOW_TIMEOUT_MS,
        );
        const email = getCurrentUserEmail();
        client.requestAccessToken(email ? { prompt, login_hint: email } : { prompt });
      });
      pending = request.finally(() => {
        clearTimeout(timer);
        pending = null;
      });
      return pending;
    };
    return tokenRequest;
  }

  /** Loads Google's sign-in script early so a later tap can open its window right away. */
  async function preload(): Promise<void> {
    await getRequester();
  }

  /** Opens Google's sign-in window. Call from a button tap so the browser allows the popup. */
  async function signIn(): Promise<string> {
    const request = await getRequester();
    const accessToken = await request('select_account');
    const response = await fetchFn(USER_INFO_URL, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    const { email } = (await response.json()) as { email?: string };
    if (!email) throw new SheetsAuthError('Google did not share an email address.');
    if (!(await isAllowedEmail(email, allowedEmailHashes))) {
      await signOut();
      throw new SheetsAuthError(PRIVATE_MESSAGE);
    }
    setCurrentUserEmail(email);
    return email;
  }

  const getAccessToken: GetAccessToken = async ({ forceRenew = false } = {}) => {
    if (!forceRenew && token && token.expiresAt - RENEW_EARLY_MS > now()) return token.value;
    if (!getCurrentUserEmail()) throw new SheetsAuthError('Please sign in to Google.');
    // After a reload the browser would block Google's window unless it follows a tap.
    // Load Google's script now so the Reconnect tap can open the window right away.
    if (!token) {
      void getRequester().catch(() => undefined);
      throw new SheetsAuthError(RECONNECT_MESSAGE);
    }
    const request = await getRequester();
    return request('');
  };

  /**
   * Gets a fresh token for the remembered account, without the account chooser. Call from a tap.
   * Once Google's script is loaded, its window opens right away, inside the tap, so it isn't blocked.
   */
  function reconnect(): Promise<void> {
    if (!getCurrentUserEmail())
      return Promise.reject(new SheetsAuthError('Please sign in to Google.'));
    const done = () => undefined;
    if (tokenRequest) return tokenRequest('').then(done);
    return getRequester()
      .then((request) => request(''))
      .then(done);
  }

  /** True when signed in but the next Google request would need a tap (no token, or it runs out soon). */
  function needsTap(): boolean {
    if (!getCurrentUserEmail()) return false;
    return !token || token.expiresAt - RENEW_ON_TAP_MS <= now();
  }

  async function signOut(): Promise<void> {
    const current = token;
    token = null;
    setCurrentUserEmail(null);
    if (current) {
      const identity = await loadIdentity();
      await new Promise<void>((resolve) => identity.accounts.oauth2.revoke(current.value, resolve));
    }
  }

  return {
    signIn,
    signOut,
    preload,
    reconnect,
    needsTap,
    getAccessToken,
    hasToken: () => token !== null,
    isSignedIn: () => getCurrentUserEmail() !== '',
  };
}

export type GoogleAuth = ReturnType<typeof createGoogleAuth>;
