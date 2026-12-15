import { afterEach, describe, expect, it, vi } from 'vitest';
import { checkForAppUpdate, getFreshCopy, setServiceWorkerRegistration } from './appUpdate';

function fakeRegistration(found: Partial<ServiceWorkerRegistration> = {}) {
  const registration = {
    installing: null,
    waiting: null,
    update: vi.fn(() => Promise.resolve()),
  } as unknown as ServiceWorkerRegistration;
  vi.mocked(registration.update).mockImplementation(() => {
    Object.assign(registration, found);
    return Promise.resolve(registration);
  });
  return registration;
}

describe('checkForAppUpdate', () => {
  afterEach(() => setServiceWorkerRegistration(undefined));

  it('says checking is not possible before the app has registered for updates', async () => {
    await expect(checkForAppUpdate()).resolves.toBe('unavailable');
  });

  it('reports a new version being installed when the check finds one', async () => {
    const registration = fakeRegistration({ installing: {} as ServiceWorker });
    setServiceWorkerRegistration(registration);
    await expect(checkForAppUpdate()).resolves.toBe('installing');
    expect(registration.update).toHaveBeenCalledTimes(1);
  });

  it('reports a new version that is already downloaded and waiting', async () => {
    setServiceWorkerRegistration(fakeRegistration({ waiting: {} as ServiceWorker }));
    await expect(checkForAppUpdate()).resolves.toBe('installing');
  });

  it('reports the latest version when nothing new is found', async () => {
    setServiceWorkerRegistration(fakeRegistration());
    await expect(checkForAppUpdate()).resolves.toBe('latest');
  });
});

describe('getFreshCopy', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('removes the stored app files and reloads, without touching saved data', async () => {
    const unregister = vi.fn(() => Promise.resolve(true));
    const deleteCache = vi.fn(() => Promise.resolve(true));
    const reload = vi.fn();
    vi.stubGlobal('navigator', {
      serviceWorker: { getRegistrations: () => Promise.resolve([{ unregister }]) },
    });
    vi.stubGlobal('caches', {
      keys: () => Promise.resolve(['workbox-precache-v2']),
      delete: deleteCache,
    });

    await getFreshCopy(reload);

    expect(unregister).toHaveBeenCalledTimes(1);
    expect(deleteCache).toHaveBeenCalledWith('workbox-precache-v2');
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('still reloads when the browser has no stored app files', async () => {
    const reload = vi.fn();
    vi.stubGlobal('navigator', {});
    vi.stubGlobal('caches', undefined);

    await getFreshCopy(reload);

    expect(reload).toHaveBeenCalledTimes(1);
  });
});
