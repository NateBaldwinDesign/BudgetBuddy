import { useState } from 'react';
import { checkForAppUpdate, getFreshCopy } from '../../app/appUpdate';
import { Button } from '../../components/Button';
import { formatLongDate } from '../../functions/formatShortDate';

type CheckState = 'idle' | 'checking' | 'installing' | 'latest' | 'failed';

const MESSAGES: Record<Exclude<CheckState, 'idle'>, string> = {
  checking: 'Checking…',
  installing: 'Installing the new version. The app will reload in a moment.',
  latest: 'You have the latest version.',
  failed: 'Couldn’t check for updates. Try “Get a fresh copy” below.',
};

export function AppVersionSection() {
  const [checkState, setCheckState] = useState<CheckState>('idle');

  const handleCheck = async () => {
    setCheckState('checking');
    try {
      const result = await checkForAppUpdate();
      setCheckState(result === 'unavailable' ? 'failed' : result);
    } catch {
      setCheckState('failed');
    }
  };

  return (
    <section className="more-page__section" aria-labelledby="app-version-heading">
      <h2 id="app-version-heading">App version</h2>
      <p className="more-page__version">
        {formatLongDate(__APP_VERSION__.date)} · {__APP_VERSION__.commit}
      </p>
      <div className="more-page__update-action">
        <Button
          variant="secondary"
          isDisabled={checkState === 'checking' || checkState === 'installing'}
          onPress={() => void handleCheck()}
        >
          Check for updates
        </Button>
        <p role="status" className="more-page__hint">
          {checkState === 'idle' ? '' : MESSAGES[checkState]}
        </p>
      </div>
      <div className="more-page__update-action">
        <Button variant="secondary" onPress={() => void getFreshCopy()}>
          Get a fresh copy
        </Button>
        <p className="more-page__hint">
          Reloads the app’s files from the internet. Your budget and unsaved changes stay safe.
        </p>
      </div>
    </section>
  );
}
