import { googleAuth, openSharedBudget, signIn, startNewBudget } from '../../data/sync/connection';
import { DEFAULT_SETTINGS } from '../../data/sync/createBudgetSpreadsheet';
import { findNextPayday } from '../../functions/findNextPayday';
import { todayPlainDate } from '../../functions/plainDate';
import { SetupWizard } from '../../patterns/SetupWizard';
import './SetupPage.css';

/** Shown until this device is connected to a budget spreadsheet. */
export function SetupPage() {
  return (
    <main className="setup-page">
      <SetupWizard
        defaultPayday={findNextPayday(DEFAULT_SETTINGS.anchorPayday, todayPlainDate())}
        onSignIn={signIn}
        onStartNew={startNewBudget}
        onOpenShared={openSharedBudget}
        initialStep={googleAuth.isSignedIn() ? 'choose' : 'welcome'}
      />
    </main>
  );
}

export default SetupPage;
