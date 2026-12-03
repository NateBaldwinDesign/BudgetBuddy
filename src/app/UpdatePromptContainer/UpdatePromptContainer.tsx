import { useRegisterSW } from 'virtual:pwa-register/react';
import { UpdatePrompt } from '../../components/UpdatePrompt';

/** Connects the service worker's "new version waiting" signal to the update prompt. */
export function UpdatePromptContainer() {
  const {
    needRefresh: [isUpdateReady, setIsUpdateReady],
    updateServiceWorker,
  } = useRegisterSW();

  return (
    <UpdatePrompt
      isUpdateReady={isUpdateReady}
      onReload={() => void updateServiceWorker(true)}
      onDismiss={() => setIsUpdateReady(false)}
    />
  );
}
