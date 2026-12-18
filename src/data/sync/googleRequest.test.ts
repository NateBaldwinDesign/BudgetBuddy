import { describe, expect, it, vi } from 'vitest';
import { createGoogleRequest } from './googleRequest';
import { SheetsAuthError, SheetsTemporaryError } from './SheetsClient';

const json = (status: number, body: unknown = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

function setup(responses: (Response | Error)[]) {
  const fetchFn = vi.fn<typeof fetch>();
  for (const response of responses) {
    if (response instanceof Error) fetchFn.mockRejectedValueOnce(response);
    else fetchFn.mockResolvedValueOnce(response);
  }
  const getAccessToken = vi.fn(({ forceRenew }: { forceRenew?: boolean } = {}) =>
    Promise.resolve(forceRenew ? 'new-token' : 'old-token'),
  );
  const sleep = vi.fn(() => Promise.resolve());
  const request = createGoogleRequest({ fetchFn, getAccessToken, sleep });
  return { fetchFn, getAccessToken, sleep, request };
}

describe('createGoogleRequest', () => {
  it('sends the access token and returns the JSON body', async () => {
    const { fetchFn, request } = setup([json(200, { ok: 1 })]);
    await expect(request('https://example.test/a')).resolves.toEqual({ ok: 1 });
    expect(new Headers(fetchFn.mock.calls[0]?.[1]?.headers).get('Authorization')).toBe(
      'Bearer old-token',
    );
  });

  it('renews an expired token once and tries again', async () => {
    const { fetchFn, getAccessToken, request } = setup([json(401), json(200, { ok: 2 })]);
    await expect(request('https://example.test/a')).resolves.toEqual({ ok: 2 });
    expect(getAccessToken).toHaveBeenLastCalledWith({ forceRenew: true });
    expect(new Headers(fetchFn.mock.calls[1]?.[1]?.headers).get('Authorization')).toBe(
      'Bearer new-token',
    );
  });

  it('asks to sign in again when the renewed token is also refused', async () => {
    const { request } = setup([json(401), json(403)]);
    await expect(request('https://example.test/a')).rejects.toBeInstanceOf(SheetsAuthError);
  });

  it('waits longer and retries when Google says "too many requests"', async () => {
    const { sleep, request } = setup([json(429), json(503), json(200, { ok: 3 })]);
    await expect(request('https://example.test/a')).resolves.toEqual({ ok: 3 });
    expect(sleep).toHaveBeenCalledTimes(2);
    const [first, second] = sleep.mock.calls.map((call) => (call as unknown[])[0] as number);
    expect(second).toBeGreaterThan(first ?? 0);
  });

  it('gives up after 3 retries with a "try again later" error', async () => {
    const { request } = setup([json(500), json(500), json(500), json(500)]);
    await expect(request('https://example.test/a')).rejects.toBeInstanceOf(SheetsTemporaryError);
  });

  it('treats a network failure (offline) as temporary', async () => {
    const { request } = setup([new TypeError('Failed to fetch')]);
    await expect(request('https://example.test/a', {}, { retries: 0 })).rejects.toBeInstanceOf(
      SheetsTemporaryError,
    );
  });

  it('gives up on a request Google never answers after 30 seconds, so saving cannot get stuck', async () => {
    vi.useFakeTimers();
    try {
      const fetchFn = vi.fn<typeof fetch>(
        (_url, init) =>
          new Promise((_resolve, reject) => {
            init?.signal?.addEventListener('abort', () =>
              reject(new DOMException('The request was stopped.', 'AbortError')),
            );
          }),
      );
      const request = createGoogleRequest({
        fetchFn,
        getAccessToken: () => Promise.resolve('token'),
        sleep: () => Promise.resolve(),
      });

      const result = expect(
        request('https://example.test/a', {}, { retries: 0 }),
      ).rejects.toBeInstanceOf(SheetsTemporaryError);
      await vi.advanceTimersByTimeAsync(29_999);
      expect(fetchFn.mock.calls[0]?.[1]?.signal?.aborted).toBe(false);
      await vi.advanceTimersByTimeAsync(1);
      await result;
    } finally {
      vi.useRealTimers();
    }
  });
});
