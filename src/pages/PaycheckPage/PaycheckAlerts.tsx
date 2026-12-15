import { useState } from 'react';
import { useLocation } from 'wouter';
import { BottomSheet } from '../../components/BottomSheet';
import { Button } from '../../components/Button';
import { ListRow } from '../../components/ListRow';
import { StatusBanner } from '../../components/StatusBanner';
import { useBillsStore, useDebtsStore } from '../../data/stores/entityStores';
import { useNeedsBalancing } from '../../data/stores/useNeedsBalancing';
import { usePeriodChoice } from '../../data/stores/usePeriodChoice';
import { usePreferencesStore } from '../../data/stores/preferencesStore';
import type { PlainDate } from '../../functions/plainDate';

type PaycheckAlertsProps = {
  /** The paycheck being shown. */
  periodId: string;
  /** Whether that paycheck is the one we're in today. */
  isCurrent: boolean;
  today: PlainDate;
};

const hasVisibleRows = (byId: Record<string, { deleted: boolean }>) =>
  Object.values(byId).some((row) => !row.deleted);

function GettingStarted() {
  const [, navigate] = useLocation();
  return (
    <section className="paycheck-page__section" aria-labelledby="getting-started-heading">
      <h2 id="getting-started-heading">Getting started</h2>
      <ul className="paycheck-page__list">
        <ListRow
          title="Add your bills and debts"
          subtitle="Enter each one once. Budget Buddy fills in every paycheck."
          onPress={() => navigate('/bills')}
        />
        <ListRow
          title="Bring in your old sheet"
          subtitle="Copy bills from your current pay-period tabs."
          onPress={() => navigate('/more/import')}
        />
        <ListRow
          title="Share with your partner"
          subtitle="So you can both see and update the budget."
          onPress={() => navigate('/more')}
        />
      </ul>
    </section>
  );
}

/** A one-line "uneven paychecks" reminder that can be hidden until the next paycheck. */
function BalanceReminder({ currentId }: { currentId: string }) {
  const [, navigate] = useLocation();
  const hiddenFor = usePreferencesStore((state) => state.balanceReminderHiddenForPeriodId);
  const hide = usePreferencesStore((state) => state.hideBalanceReminder);
  const [isAsking, setIsAsking] = useState(false);
  if (hiddenFor === currentId) return null;
  return (
    <>
      <StatusBanner
        level="watch"
        reasons={[]}
        title="Some paychecks are uneven"
        isCompact
        action={
          <Button variant="quiet" onPress={() => navigate('/bills/balance')}>
            Review
          </Button>
        }
        onDismiss={() => setIsAsking(true)}
      />
      <BottomSheet
        title="Hide until your next paycheck?"
        isOpen={isAsking}
        onOpenChange={setIsAsking}
        footer={
          <>
            <Button onPress={() => setIsAsking(false)}>Cancel</Button>
            <Button
              variant="primary"
              onPress={() => {
                hide(currentId);
                setIsAsking(false);
              }}
            >
              Hide
            </Button>
          </>
        }
      >
        <p>
          We won’t show this again until your next paycheck starts. You can balance paychecks any
          time from More › Balance my bills.
        </p>
      </BottomSheet>
    </>
  );
}

/** First steps and uneven-paycheck notices; unfinished money is reviewed in the summary. */
export function PaycheckAlerts({ today }: PaycheckAlertsProps) {
  const hasBills = useBillsStore((state) => hasVisibleRows(state.byId));
  const hasDebts = useDebtsStore((state) => hasVisibleRows(state.byId));
  const { currentId } = usePeriodChoice(today);
  const needsBalancing = useNeedsBalancing(today);

  if (!hasBills && !hasDebts) return <GettingStarted />;

  return <>{needsBalancing && currentId && <BalanceReminder currentId={currentId} />}</>;
}
