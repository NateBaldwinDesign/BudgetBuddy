import { useEffect, useRef } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { setServiceWorkerRegistration } from '../appUpdate';

export const UPDATE_CHECK_INTERVAL_MS = 30 * 60 * 1000;

/** True while someone is typing or has a sheet/dialog open, so a reload would lose their place. */
function isSomeoneBusy(): boolean {
  const active = document.activeElement;
  if (active instanceof HTMLElement) {
    if (active.isContentEditable) return true;
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(active.tagName)) return true;
  }
  return document.querySelector('[role="dialog"], [role="alertdialog"]') !== null;
}

/**
 * Keeps the installed app on the latest version. Home-screen apps usually resume instead of
 * reloading, so we also look for a new version whenever the app comes back on screen and on a
 * timer. A new version is installed straight away, unless someone is mid-edit; then it waits
 * until the app goes to the background.
 */
export function AutoUpdateContainer() {
  const registrationRef = useRef<ServiceWorkerRegistration | undefined>(undefined);
  const {
    needRefresh: [isUpdateReady],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, registration) {
      registrationRef.current = registration;
      setServiceWorkerRegistration(registration);
    },
  });

  useEffect(() => {
    const checkForUpdate = () => {
      void registrationRef.current?.update().catch(() => undefined);
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') checkForUpdate();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    const timer = window.setInterval(checkForUpdate, UPDATE_CHECK_INTERVAL_MS);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    if (!isUpdateReady) return;
    const install = () => void updateServiceWorker(true);
    if (document.visibilityState === 'hidden' || !isSomeoneBusy()) {
      install();
      return;
    }
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') install();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, [isUpdateReady, updateServiceWorker]);

  return null;
}
