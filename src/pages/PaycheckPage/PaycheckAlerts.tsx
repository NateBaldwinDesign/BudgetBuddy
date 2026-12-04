import { useLocation } from 'wouter';
import { useShallow } from 'zustand/react/shallow';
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

/** Things that need attention above this paycheck: first steps, uneven paychecks, and bills left unpaid from earlier paychecks. */
export function PaycheckAlerts({ periodId, isCurrent, today }: PaycheckAlertsProps) {
  const [, navigate] = useLocation();
  const hasBills = useBillsStore((state) => hasVisibleRows(state.byId));
  const hasDebts = useDebtsStore((state) => hasVisibleRows(state.byId));
  const { periods } = usePeriodChoice(today);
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
      {needsBalancing && (
        <StatusBanner
          level="watch"
          reasons={[]}
          title="Some paychecks are uneven"
          message="One of your next few paychecks has a lot more bills than the others. Moving a few now gives you time to plan."
          action={
            <Button onPress={() => navigate('/bills/balance')}>
              Review and balance paychecks now
            </Button>
          }
        />
      )}
      {earlierOverdue.length > 0 && (
        <section className="paycheck-page__section" aria-labelledby="earlier-overdue-heading">
          <h2 id="earlier-overdue-heading">Still unpaid from earlier paychecks</h2>
          <OccurrenceList occurrences={earlierOverdue} periods={periods} today={today} />
        </section>
      )}
    </>
  );
}
