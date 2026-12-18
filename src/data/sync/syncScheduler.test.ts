import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LOCAL_CHANGE_EVENT } from '../storage/saveEntity';
import { createSyncScheduler } from './syncScheduler';

let runSync: ReturnType<typeof vi.fn<() => Promise<void>>>;
let stop: () => void;

beforeEach(() => {
  vi.useFakeTimers();
  runSync = vi.fn(() => Promise.resolve());
});
afterEach(() => {
  stop();
  vi.useRealTimers();
});

describe('createSyncScheduler', () => {
  it('syncs when the app opens and then every minute while visible', async () => {
    stop = createSyncScheduler({ runSync }).start();
    await vi.advanceTimersByTimeAsync(0);
    expect(runSync).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(runSync).toHaveBeenCalledTimes(2);
  });

  it('waits about 3 seconds after an edit, grouping quick edits into one sync', async () => {
    stop = createSyncScheduler({ runSync }).start();
    await vi.advanceTimersByTimeAsync(0);
    runSync.mockClear();
    window.dispatchEvent(new Event(LOCAL_CHANGE_EVENT));
    await vi.advanceTimersByTimeAsync(1000);
    window.dispatchEvent(new Event(LOCAL_CHANGE_EVENT));
    await vi.advanceTimersByTimeAsync(2999);
    expect(runSync).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(runSync).toHaveBeenCalledTimes(1);
  });

  it('syncs right away when the connection comes back or the window gets focus', async () => {
    stop = createSyncScheduler({ runSync }).start();
    await vi.advanceTimersByTimeAsync(0);
    runSync.mockClear();
    window.dispatchEvent(new Event('online'));
    await vi.advanceTimersByTimeAsync(0);
    window.dispatchEvent(new Event('focus'));
    await vi.advanceTimersByTimeAsync(0);
    expect(runSync).toHaveBeenCalledTimes(2);
  });

  it('never runs two syncs at once; a request during a sync runs once afterward', async () => {
    let finish = () => {};
    runSync.mockImplementationOnce(() => new Promise<void>((resolve) => (finish = resolve)));
    const scheduler = createSyncScheduler({ runSync });
    stop = scheduler.start();
    await vi.advanceTimersByTimeAsync(0);
    scheduler.syncNow();
    scheduler.syncNow();
    expect(runSync).toHaveBeenCalledTimes(1);
    finish();
    await vi.advanceTimersByTimeAsync(0);
    expect(runSync).toHaveBeenCalledTimes(2);
  });

  it('tells the app its data may be out of date when it goes to the background', async () => {
    const onHidden = vi.fn();
    stop = createSyncScheduler({ runSync, onHidden }).start();
    await vi.advanceTimersByTimeAsync(0);
    const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    try {
      document.dispatchEvent(new Event('visibilitychange'));
      expect(onHidden).toHaveBeenCalledTimes(1);
    } finally {
      visibility.mockRestore();
    }
  });
});
