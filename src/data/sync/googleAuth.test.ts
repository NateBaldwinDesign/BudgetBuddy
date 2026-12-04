import { beforeEach, describe, expect, it, vi } from 'vitest';
import { hashEmail } from '../../functions/isAllowedEmail';
import { getCurrentUserEmail } from '../storage/currentUser';
import { createGoogleAuth, type GoogleIdentity } from './googleAuth';
import { SheetsAuthError } from './SheetsClient';

interface TokenRequest {
  prompt?: string;
  login_hint?: string;
}

function fakeGoogle(responses: Record<string, unknown>[]) {
  const requests: TokenRequest[] = [];
  const revoke = vi.fn((_token: string, done: () => void) => done());
  let config: {
    callback: (response: Record<string, unknown>) => void;
    error_callback?: (error: { type: string }) => void;
    scope: string;
  };
  const identity: GoogleIdentity = {
    accounts: {
      oauth2: {
        initTokenClient: (options) => {
          config = options;
          return {
            requestAccessToken: (request: TokenRequest = {}) => {
              requests.push(request);
              const response = responses.shift() ?? {};
              if (response.popupFails) config.error_callback?.({ type: 'popup_failed_to_open' });
              else config.callback(response);
            },
          };
        },
        revoke,
      },
    },
  };
  return { identity, requests, revoke, scope: () => config.scope };
}

const userInfo = () =>
  Promise.resolve(new Response(JSON.stringify({ email: 'nate@example.com' }), { status: 200 }));

beforeEach(() => localStorage.clear());

describe('createGoogleAuth', () => {
  it('signs in with only the narrow scopes and remembers who we are', async () => {
    const google = fakeGoogle([{ access_token: 'token-1', expires_in: 3600 }]);
    const auth = createGoogleAuth({
      clientId: 'client',
      loadIdentity: () => Promise.resolve(google.identity),
      fetchFn: userInfo,
    });

    await expect(auth.signIn()).resolves.toBe('nate@example.com');
    expect(google.scope()).toBe('https://www.googleapis.com/auth/drive.file openid email');
    expect(getCurrentUserEmail()).toBe('nate@example.com');
    await expect(auth.getAccessToken()).resolves.toBe('token-1');
  });

  it('renews quietly (no prompt) when the token is close to expiring', async () => {
    let time = 0;
    const google = fakeGoogle([
      { access_token: 'token-1', expires_in: 3600 },
      { access_token: 'token-2', expires_in: 3600 },
    ]);
    const auth = createGoogleAuth({
      clientId: 'client',
      loadIdentity: () => Promise.resolve(google.identity),
      fetchFn: userInfo,
      now: () => time,
    });
    await auth.signIn();
    time = 3_590_000;

    await expect(auth.getAccessToken()).resolves.toBe('token-2');
    expect(google.requests[1]).toEqual({ prompt: '', login_hint: 'nate@example.com' });
  });

  it('says "sign in again" when the quiet renewal is blocked', async () => {
    const google = fakeGoogle([
      { access_token: 'token-1', expires_in: 3600 },
      { popupFails: true },
    ]);
    const auth = createGoogleAuth({
      clientId: 'client',
      loadIdentity: () => Promise.resolve(google.identity),
      fetchFn: userInfo,
    });
    await auth.signIn();

    await expect(auth.getAccessToken({ forceRenew: true })).rejects.toBeInstanceOf(SheetsAuthError);
  });

  it('after a reload, waits for a tap instead of opening Google’s window on its own', async () => {
    localStorage.setItem('budget-buddy.user-email', 'nate@example.com');
    const google = fakeGoogle([{ access_token: 'token-1', expires_in: 3600 }]);
    const auth = createGoogleAuth({
      clientId: 'client',
      loadIdentity: () => Promise.resolve(google.identity),
    });

    expect(auth.isSignedIn()).toBe(true);
    expect(auth.hasToken()).toBe(false);
    await expect(auth.getAccessToken()).rejects.toBeInstanceOf(SheetsAuthError);
    expect(google.requests).toHaveLength(0);
  });

  it('reconnects with one tap, skipping the account chooser', async () => {
    localStorage.setItem('budget-buddy.user-email', 'nate@example.com');
    const google = fakeGoogle([{ access_token: 'token-1', expires_in: 3600 }]);
    const auth = createGoogleAuth({
      clientId: 'client',
      loadIdentity: () => Promise.resolve(google.identity),
    });

    await auth.reconnect();

    expect(google.requests).toEqual([{ prompt: '', login_hint: 'nate@example.com' }]);
    expect(auth.hasToken()).toBe(true);
    await expect(auth.getAccessToken()).resolves.toBe('token-1');
  });

  it('signing out revokes the token and forgets it', async () => {
    const google = fakeGoogle([
      { access_token: 'token-1', expires_in: 3600 },
      { popupFails: true },
    ]);
    const auth = createGoogleAuth({
      clientId: 'client',
      loadIdentity: () => Promise.resolve(google.identity),
      fetchFn: userInfo,
    });
    await auth.signIn();
    await auth.signOut();

    expect(google.revoke).toHaveBeenCalledWith('token-1', expect.any(Function));
    expect(getCurrentUserEmail()).toBe('');
    await expect(auth.getAccessToken()).rejects.toBeInstanceOf(SheetsAuthError);
  });

  it('turns away Google accounts that aren’t ours and forgets them', async () => {
    const google = fakeGoogle([{ access_token: 'token-1', expires_in: 3600 }]);
    const auth = createGoogleAuth({
      clientId: 'client',
      loadIdentity: () => Promise.resolve(google.identity),
      fetchFn: userInfo,
      allowedEmailHashes: [await hashEmail('anna@example.com')],
    });

    await expect(auth.signIn()).rejects.toThrow('This budget is private');
    expect(google.revoke).toHaveBeenCalledWith('token-1', expect.any(Function));
    expect(getCurrentUserEmail()).toBe('');
    expect(auth.hasToken()).toBe(false);
  });

  it('lets in accounts on the allowed list', async () => {
    const google = fakeGoogle([{ access_token: 'token-1', expires_in: 3600 }]);
    const auth = createGoogleAuth({
      clientId: 'client',
      loadIdentity: () => Promise.resolve(google.identity),
      fetchFn: userInfo,
      allowedEmailHashes: [await hashEmail('nate@example.com')],
    });
    await expect(auth.signIn()).resolves.toBe('nate@example.com');
  });
});
