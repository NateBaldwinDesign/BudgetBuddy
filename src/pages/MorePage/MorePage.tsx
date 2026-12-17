import { useState } from 'react';
import { useLocation } from 'wouter';
import { ListRow } from '../../components/ListRow';
import { ChoiceGroup } from '../../components/ChoiceGroup';
import { useConnectionStore } from '../../data/stores/connectionStore';
import type { ConflictRecord } from '../../data/storage/database';
import { spreadsheetUrl, syncController, syncScheduler } from '../../data/sync/connection';
import { resolveConflict, type ConflictChoice } from '../../data/sync/resolveConflict';
import { useSyncStatusStore } from '../../data/sync/syncStatusStore';
import { SyncIssuesView } from '../../views/SyncIssuesView';
import {
  usePreferencesStore,
  type ContrastPreference,
  type ThemePreference,
} from '../../data/stores/preferencesStore';
import { AppVersionSection } from './AppVersionSection';
import { BudgetSettingsSection } from './BudgetSettingsSection';
import { SharingSection } from './SharingSection';
import { SignOutSection } from './SignOutSection';
import './MorePage.css';

const THEME_OPTIONS = [
  { value: 'system', label: 'Match device' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
] as const satisfies readonly { value: ThemePreference; label: string }[];

const CONTRAST_OPTIONS = [
  { value: 'system', label: 'Match device' },
  { value: 'normal', label: 'Regular' },
  { value: 'more', label: 'High' },
  { value: 'less', label: 'Low' },
] as const satisfies readonly { value: ContrastPreference; label: string }[];

function SyncIssuesSection() {
  const conflicts = useSyncStatusStore((state) => state.conflicts);
  const needsAttention = useSyncStatusStore((state) => state.needsAttention);
  const [busyConflictId, setBusyConflictId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  if (conflicts.length === 0 && needsAttention.length === 0) return null;

  const spreadsheetId = useConnectionStore.getState().spreadsheetId;
  const handleResolve = async (conflict: ConflictRecord, choice: ConflictChoice) => {
    setBusyConflictId(conflict.id);
    setError(null);
    try {
      await resolveConflict(conflict, choice);
      await syncController.refreshCounts();
      syncScheduler.syncNow();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'The funding choice could not be saved. Try again.',
      );
    } finally {
      setBusyConflictId(null);
    }
  };

  return (
    <section className="more-page__section" aria-labelledby="sync-heading">
      <h2 id="sync-heading">Saving to Google Sheets</h2>
      {error && <p role="alert">{error}</p>}
      <SyncIssuesView
        conflicts={conflicts}
        needsAttention={needsAttention}
        sheetUrl={spreadsheetId ? spreadsheetUrl(spreadsheetId) : undefined}
        busyConflictId={busyConflictId}
        onResolve={(conflict, choice) => void handleResolve(conflict, choice)}
      />
    </section>
  );
}

export function MorePage() {
  const theme = usePreferencesStore((state) => state.theme);
  const contrast = usePreferencesStore((state) => state.contrast);
  const setTheme = usePreferencesStore((state) => state.setTheme);
  const setContrast = usePreferencesStore((state) => state.setContrast);
  const [, navigate] = useLocation();

  return (
    <>
      <h1>More</h1>
      <SyncIssuesSection />
      <ul className="more-page__links" aria-label="Manage">
        <ListRow
          title="Balance my bills"
          subtitle="Even out bills across your next few paychecks"
          onPress={() => navigate('/bills/balance')}
        />
        <ListRow
          title="Categories"
          subtitle="Labels that group bills, debts, and allowances"
          onPress={() => navigate('/more/categories')}
        />
        <ListRow
          title="Income"
          subtitle="Paychecks and other money coming in"
          onPress={() => navigate('/more/income')}
        />
        <ListRow
          title="Where our money is"
          subtitle="Nicknames and balances for checking, savings, and cash"
          onPress={() => navigate('/more/money')}
        />
        <ListRow
          title="Pay calendar"
          subtitle="Paste your employer’s list of paydays"
          onPress={() => navigate('/more/pay-calendar')}
        />
        <ListRow
          title="Past paychecks"
          subtitle="Look back at paychecks that have ended"
          onPress={() => navigate('/more/past-paychecks')}
        />
        <ListRow
          title="Check against the bank"
          subtitle="Choose a Chase checking file to spot what’s missing"
          onPress={() => navigate('/more/bank-check')}
        />
        <ListRow
          title="Check against our sheet"
          subtitle="Paste bill rows to spot differences"
          onPress={() => navigate('/more/sheet-check')}
        />
        <ListRow
          title="Import from old sheets"
          subtitle="Bring in bills and limits from your old pay-period tabs"
          onPress={() => navigate('/more/import')}
        />
      </ul>
      <BudgetSettingsSection />
      <SharingSection />
      <section className="more-page__section" aria-labelledby="display-heading">
        <h2 id="display-heading">Display</h2>
        <ChoiceGroup label="Theme" options={THEME_OPTIONS} value={theme} onChange={setTheme} />
        <ChoiceGroup
          label="Contrast"
          options={CONTRAST_OPTIONS}
          value={contrast}
          onChange={setContrast}
        />
      </section>
      <SignOutSection />
      <AppVersionSection />
    </>
  );
}

export default MorePage;
