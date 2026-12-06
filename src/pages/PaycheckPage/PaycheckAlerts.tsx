import { useState } from 'react';
import { useLocation } from 'wouter';
import { useShallow } from 'zustand/react/shallow';
import { BottomSheet } from '../../components/BottomSheet';
import { Button } from '../../components/Button';
import { ListRow } from '../../components/ListRow';
import { StatusBanner } from '../../components/StatusBanner';
import {
  useBillOccurrencesStore,
  useBillsStore,
  useDebtsStore,
} from '../../data/stores/entityStores';
import { useGraceDaysByItemId } from '../../data/stores/useGraceDaysByItemId';
import { useNeedsBalancing } from '../../data/stores/useNeedsBalancing';
import { usePeriodChoice } from '../../data/stores/usePeriodChoice';
import { usePreferencesStore } from '../../data/stores/preferencesStore';
import { listOverdue } from '../../functions/listOverdue';
import type { PlainDate } from '../../functions/plainDate';
import { OccurrenceList } from '../../patterns/OccurrenceList';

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

/** Things that need attention above this paycheck: first steps, uneven paychecks, and bills left unpaid from earlier paychecks. */
export function PaycheckAlerts({ periodId, isCurrent, today }: PaycheckAlertsProps) {
  const hasBills = useBillsStore((state) => hasVisibleRows(state.byId));
  const hasDebts = useDebtsStore((state) => hasVisibleRows(state.byId));
  const { periods, currentId } = usePeriodChoice(today);
  const occurrences = useBillOccurrencesStore(
    useShallow((state) =>
      Object.values(state.byId).filter((row) => !row.deleted && row.periodId !== periodId),
    ),
  );
  const graceDaysByItemId = useGraceDaysByItemId();
  const needsBalancing = useNeedsBalancing(today);

  if (!hasBills && !hasDebts) return <GettingStarted />;

  const earlierOverdue = isCurrent
    ? listOverdue(occurrences, today, graceDaysByItemId).map(({ occurrence }) => occurrence)
    : [];

  return (
    <>
      {needsBalancing && currentId && <BalanceReminder currentId={currentId} />}
      {earlierOverdue.length > 0 && (
        <section className="paycheck-page__section" aria-labelledby="earlier-overdue-heading">
          <h2 id="earlier-overdue-heading">Still unpaid from earlier paychecks</h2>
          <OccurrenceList occurrences={earlierOverdue} periods={periods} today={today} />
        </section>
      )}
    </>
  );
}
