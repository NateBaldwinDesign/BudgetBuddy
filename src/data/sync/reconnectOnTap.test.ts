import { describe, expect, it, vi } from 'vitest';
import { createReconnector } from './reconnectOnTap';

function setup({ needsTap = true, reconnectFails = false } = {}) {
  const auth = {
    needsTap: vi.fn(() => needsTap),
    reconnect: vi.fn(() =>
      reconnectFails ? Promise.reject(new Error('blocked')) : Promise.resolve(),
    ),
  };
  const syncNow = vi.fn();
  const reconnector = createReconnector({ auth, syncNow });
  return { auth, syncNow, reconnector };
}

describe('createReconnector', () => {
  it('Retry reconnects to Google first whenever a tap is needed, then syncs', async () => {
    const { auth, syncNow, reconnector } = setup();

    await reconnector.retry();

    expect(auth.reconnect).toHaveBeenCalledTimes(1);
    expect(syncNow).toHaveBeenCalledTimes(1);
  });

  it('stops showing "Not connected" as soon as Google reconnects, before the sync finishes', async () => {
    const onConnected = vi.fn();
    const { auth } = setup();
    const syncNow = vi.fn(() => expect(onConnected).toHaveBeenCalledTimes(1));
    const reconnector = createReconnector({ auth, syncNow, onConnected });

    await reconnector.retry();

    expect(syncNow).toHaveBeenCalledTimes(1);
  });

  it('keeps "Not connected" when reconnecting fails', async () => {
    const onConnected = vi.fn();
    const { auth } = setup({ reconnectFails: true });
    const reconnector = createReconnector({ auth, syncNow: vi.fn(), onConnected });

    await reconnector.retry();

    expect(onConnected).not.toHaveBeenCalled();
  });

  it('Retry just syncs when Google is still connected', async () => {
    const { auth, syncNow, reconnector } = setup({ needsTap: false });

    await reconnector.retry();

    expect(auth.reconnect).not.toHaveBeenCalled();
    expect(syncNow).toHaveBeenCalledTimes(1);
  });

  it('a tap anywhere reconnects quietly and syncs when needed', async () => {
    const { auth, syncNow, reconnector } = setup();

    await reconnector.onTap();

    expect(auth.reconnect).toHaveBeenCalledTimes(1);
    expect(syncNow).toHaveBeenCalledTimes(1);
  });

  it('a tap does nothing while Google is still connected', async () => {
    const { auth, syncNow, reconnector } = setup({ needsTap: false });

    await reconnector.onTap();

    expect(auth.reconnect).not.toHaveBeenCalled();
    expect(syncNow).not.toHaveBeenCalled();
  });

  it('after a quiet reconnect fails, later taps leave it to the Reconnect button', async () => {
    const { auth, reconnector } = setup({ reconnectFails: true });

    await reconnector.onTap();
    await reconnector.onTap();

    expect(auth.reconnect).toHaveBeenCalledTimes(1);
  });

  it('a successful Retry turns quiet reconnecting back on', async () => {
    const { auth, reconnector } = setup({ reconnectFails: true });
    await reconnector.onTap();
    auth.reconnect.mockImplementation(() => Promise.resolve());

    await reconnector.retry();
    await reconnector.onTap();

    expect(auth.reconnect).toHaveBeenCalledTimes(3);
  });
});
