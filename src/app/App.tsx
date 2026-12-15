import { lazy, Suspense, useEffect } from 'react';
import { Redirect, Route, Router, Switch } from 'wouter';
import { useHashLocation } from 'wouter/use-hash-location';
import { applyDisplayPreferences, usePreferencesStore } from '../data/stores/preferencesStore';
import { useConnectionStore } from '../data/stores/connectionStore';
import { loadAllStores } from '../data/stores/entityStores';
import { applyAutoPay, markOccurrenceUnpaid } from '../data/stores/occurrenceActions';
import { fillUpcoming } from '../data/stores/payPeriodActions';
import { copyNotesToMerchants } from '../data/stores/spendingActions';
import {
  preloadGoogleSignIn,
  reconnectOnTap,
  retrySync,
  syncScheduler,
} from '../data/sync/connection';
import { useSyncStatus, useSyncStatusStore } from '../data/sync/syncStatusStore';
import { useOnlineStatus } from '../functions/useOnlineStatus';
import { ToastRegion, toastQueue } from '../components/Toast';
import { AppShell } from '../patterns/AppShell';
import { describeAutoPay } from './describeAutoPay';
import { LeftoverPromptContainer } from './LeftoverPromptContainer';
import { AutoUpdateContainer } from './AutoUpdateContainer';
import { useSavingsPlanActivation } from './useSavingsPlanActivation';
import { Button } from '../components/Button';
import { StatusBanner } from '../components/StatusBanner';

const SavingsPage = lazy(() => import('../pages/SavingsPage/SavingsPage'));
const MoneyLocationsPage = lazy(() => import('../pages/MoneyLocationsPage/MoneyLocationsPage'));
const PaycheckPage = lazy(() => import('../pages/PaycheckPage/PaycheckPage'));
const BillsPage = lazy(() => import('../pages/BillsPage/BillsPage'));
const DebtsPage = lazy(() => import('../pages/DebtsPage/DebtsPage'));
const DebtDetailPage = lazy(() => import('../pages/DebtDetailPage/DebtDetailPage'));
const GoalDetailPage = lazy(() => import('../pages/GoalDetailPage/GoalDetailPage'));
const MiniBudgetPage = lazy(() => import('../pages/MiniBudgetPage/MiniBudgetPage'));
const IncomePage = lazy(() => import('../pages/IncomePage/IncomePage'));
const MorePage = lazy(() => import('../pages/MorePage/MorePage'));
const SetupPage = lazy(() => import('../pages/SetupPage/SetupPage'));
const AllowancesPage = lazy(() => import('../pages/AllowancesPage/AllowancesPage'));
const CategoriesPage = lazy(() => import('../pages/CategoriesPage/CategoriesPage'));
const PayCalendarPage = lazy(() => import('../pages/PayCalendarPage/PayCalendarPage'));
const SheetCheckPage = lazy(() => import('../pages/SheetCheckPage/SheetCheckPage'));
const BankCheckPage = lazy(() => import('../pages/BankCheckPage/BankCheckPage'));
const BalancePage = lazy(() => import('../pages/BalancePage/BalancePage'));
const ImportPage = lazy(() => import('../pages/ImportPage/ImportPage'));
const PastPaychecksPage = lazy(() => import('../pages/PastPaychecksPage/PastPaychecksPage'));
const PastPaychecksImportPage = lazy(
  () => import('../pages/PastPaychecksImportPage/PastPaychecksImportPage'),
);
const NotFoundPage = lazy(() => import('../pages/NotFoundPage/NotFoundPage'));

function useDisplayPreferences() {
  const theme = usePreferencesStore((state) => state.theme);
  const contrast = usePreferencesStore((state) => state.contrast);
  useEffect(() => {
    applyDisplayPreferences(document.documentElement, { theme, contrast });
  }, [theme, contrast]);
}

/** Loads saved data, starts background syncing, and keeps the online/offline state in the sync status. */
function useSync(isOnline: boolean) {
  useEffect(() => {
    void loadAllStores();
    preloadGoogleSignIn();
    return syncScheduler.start();
  }, []);
  useReconnectOnTap();
  useEffect(() => {
    useSyncStatusStore.setState({ isOnline });
  }, [isOnline]);
  useFillAfterFirstSync();
}

/** Uses the next tap anywhere to reconnect to Google when needed (Google's window needs a tap). */
function useReconnectOnTap() {
  useEffect(() => {
    const onTap = () => void reconnectOnTap();
    document.addEventListener('click', onTap, { capture: true });
    return () => document.removeEventListener('click', onTap, { capture: true });
  }, []);
}

/**
 * Fills in upcoming pay periods and applies auto-pay once per session, after the first sync,
 * so a partner's edits arrive before anything new is generated. Also copies old purchase notes
 * into the new Where field, once per device.
 */
function useFillAfterFirstSync() {
  const lastSyncedAt = useSyncStatusStore((state) => state.lastSyncedAt);
  const hasSynced = lastSyncedAt !== null;
  useEffect(() => {
    if (hasSynced) void fillAndApplyAutoPay();
  }, [hasSynced]);
}

async function fillAndApplyAutoPay() {
  await fillUpcoming();
  const notice = describeAutoPay(await applyAutoPay(), markOccurrenceUnpaid);
  if (notice) toastQueue.add(notice);
  await copyNotesToMerchants();
}

export function App() {
  useDisplayPreferences();
  const isOnline = useOnlineStatus();
  useSync(isOnline);
  const savingsActivation = useSavingsPlanActivation(isOnline);
  const syncStatus = useSyncStatus();
  const isConnected = useConnectionStore((state) => state.spreadsheetId !== '');

  if (!isConnected) {
    return (
      <Suspense fallback={<p role="status">Loading…</p>}>
        <SetupPage />
      </Suspense>
    );
  }

  return (
    <Router hook={useHashLocation}>
      <AppShell
        syncStatus={syncStatus}
        isOnline={isOnline}
        onRetrySync={() => void retrySync()}
        notice={
          <>
            <AutoUpdateContainer />
            {savingsActivation.error && (
              <StatusBanner
                level="watch"
                reasons={[]}
                title="Savings reservations need attention"
                message={savingsActivation.error}
                action={<Button onPress={() => void savingsActivation.retry()}>Retry</Button>}
              />
            )}
            <LeftoverPromptContainer />
            <ToastRegion />
          </>
        }
      >
        <Suspense fallback={<p role="status">Loading…</p>}>
          <Switch>
            <Route path="/">
              <Redirect to="/paycheck" replace />
            </Route>
            <Route path="/paycheck/:tab?" component={PaycheckPage} />
            <Route path="/spending">
              <Redirect to="/paycheck/spending" replace />
            </Route>
            <Route path="/bills" component={BillsPage} />
            <Route path="/bills/balance" component={BalancePage} />
            <Route path="/debts" component={DebtsPage} />
            <Route path="/debts/:id" component={DebtDetailPage} />
            <Route path="/savings" component={SavingsPage} />
            <Route path="/savings/:id" component={GoalDetailPage} />
            <Route path="/income">
              <Redirect to="/more/income" replace />
            </Route>
            <Route path="/allowances" component={AllowancesPage} />
            <Route path="/allowances/:id" component={MiniBudgetPage} />
            <Route path="/plan">
              <Redirect to="/bills" replace />
            </Route>
            <Route path="/more" component={MorePage} />
            <Route path="/more/categories" component={CategoriesPage} />
            <Route path="/more/pay-calendar">
              <PayCalendarPage />
            </Route>
            <Route path="/more/sheet-check" component={SheetCheckPage} />
            <Route path="/more/bank-check" component={BankCheckPage} />
            <Route path="/more/import" component={ImportPage} />
            <Route path="/more/past-paychecks" component={PastPaychecksPage} />
            <Route path="/more/past-paychecks/import" component={PastPaychecksImportPage} />
            <Route path="/more/income" component={IncomePage} />
            <Route path="/more/savings">
              <Redirect to="/savings" replace />
            </Route>
            <Route path="/more/money" component={MoneyLocationsPage} />
            <Route component={NotFoundPage} />
          </Switch>
        </Suspense>
      </AppShell>
    </Router>
  );
}
