export type UpdateCheckResult = 'installing' | 'latest' | 'unavailable';

let serviceWorkerRegistration: ServiceWorkerRegistration | undefined;

/** Called by AutoUpdateContainer once the browser has registered the app for updates. */
export function setServiceWorkerRegistration(registration: ServiceWorkerRegistration | undefined) {
  serviceWorkerRegistration = registration;
}

/**
 * Asks the server for a newer version. When one is found, AutoUpdateContainer installs it and
 * reloads the app on its own.
 */
export async function checkForAppUpdate(): Promise<UpdateCheckResult> {
  const registration = serviceWorkerRegistration;
  if (!registration) return 'unavailable';
  await registration.update();
  return registration.installing || registration.waiting ? 'installing' : 'latest';
}

/**
 * Throws away the stored app files and reloads, so the browser downloads the latest version.
 * Budget data lives in IndexedDB and is not touched.
 */
export async function getFreshCopy(reload: () => void = () => window.location.reload()) {
  try {
    const registrations = (await navigator.serviceWorker?.getRegistrations()) ?? [];
    await Promise.all(registrations.map((registration) => registration.unregister()));
    if (typeof caches !== 'undefined') {
      const names = await caches.keys();
      await Promise.all(names.map((name) => caches.delete(name)));
    }
  } finally {
    reload();
  }
}
