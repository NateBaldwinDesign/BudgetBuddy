import { lazy, Suspense, useEffect } from 'react';
import { Route, Router, Switch } from 'wouter';
import { useHashLocation } from 'wouter/use-hash-location';
import { applyDisplayPreferences, usePreferencesStore } from '../data/stores/preferencesStore';
import { syncScheduler } from '../data/sync/connection';
import { useSyncStatus, useSyncStatusStore } from '../data/sync/syncStatusStore';
import { useOnlineStatus } from '../functions/useOnlineStatus';
import { AppShell } from '../patterns/AppShell';
import { UpdatePromptContainer } from './UpdatePromptContainer';

const HomePage = lazy(() => import('../pages/HomePage/HomePage'));
const PaycheckPage = lazy(() => import('../pages/PaycheckPage/PaycheckPage'));
const SpendingPage = lazy(() => import('../pages/SpendingPage/SpendingPage'));
const PlanPage = lazy(() => import('../pages/PlanPage/PlanPage'));
const MorePage = lazy(() => import('../pages/MorePage/MorePage'));
const NotFoundPage = lazy(() => import('../pages/NotFoundPage/NotFoundPage'));

function useDisplayPreferences() {
  const theme = usePreferencesStore((state) => state.theme);
  const contrast = usePreferencesStore((state) => state.contrast);
  useEffect(() => {
    applyDisplayPreferences(document.documentElement, { theme, contrast });
  }, [theme, contrast]);
}

/** Starts background syncing and keeps the online/offline state in the sync status. */
function useSync(isOnline: boolean) {
  useEffect(() => syncScheduler.start(), []);
  useEffect(() => {
    useSyncStatusStore.setState({ isOnline });
  }, [isOnline]);
}

export function App() {
  useDisplayPreferences();
  const isOnline = useOnlineStatus();
  useSync(isOnline);
  const syncStatus = useSyncStatus();

  return (
    <Router hook={useHashLocation}>
      <AppShell
        syncStatus={syncStatus}
        isOnline={isOnline}
        onRetrySync={syncScheduler.syncNow}
        notice={<UpdatePromptContainer />}
      >
        <Suspense fallback={<p role="status">Loading…</p>}>
          <Switch>
            <Route path="/" component={HomePage} />
            <Route path="/paycheck" component={PaycheckPage} />
            <Route path="/spending" component={SpendingPage} />
            <Route path="/plan" component={PlanPage} />
            <Route path="/more" component={MorePage} />
            <Route component={NotFoundPage} />
          </Switch>
        </Suspense>
      </AppShell>
    </Router>
  );
}
