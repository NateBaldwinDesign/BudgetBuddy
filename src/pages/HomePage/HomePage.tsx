import { useMemo, type ReactNode } from 'react';
import { useLocation } from 'wouter';
import { useShallow } from 'zustand/react/shallow';
import { Button } from '../../components/Button';
import { DebtCard } from '../../components/DebtCard';
import { EmptyState } from '../../components/EmptyState';
import { LimitCard } from '../../components/LimitCard';
import { ListRow } from '../../components/ListRow';
import { PeriodSummary } from '../../components/PeriodSummary';
import { StatCard } from '../../components/StatCard';
import { StatusBanner } from '../../components/StatusBanner';
import {
  useBillOccurrencesStore,
  useBillsStore,
  useDebtsStore,
  useMoneyLocationsStore,
} from '../../data/stores/entityStores';
import { useDebts, usePaidByDebt } from '../../data/stores/useDebts';
import { useNeedsBalancing } from '../../data/stores/useNeedsBalancing';
import { useLimitSummaries } from '../../data/stores/useLimitSummaries';
import { usePeriodChoice } from '../../data/stores/usePeriodChoice';
import { usePeriodTotals } from '../../data/stores/usePeriodTotals';
import { estimatePayoff } from '../../functions/estimatePayoff';
import { formatMoney } from '../../functions/formatMoney';
import { getPeriodHealth } from '../../functions/getPeriodHealth';
import { listOverdue } from '../../functions/listOverdue';
import { listUpcoming } from '../../functions/listUpcoming';
import { todayPlainDate, type PlainDate } from '../../functions/plainDate';
import { OccurrenceList } from '../../patterns/OccurrenceList';
import { AddPurchaseButton } from '../../views/PurchaseSheet';
import './HomePage.css';

const UPCOMING_DAYS = 14;

const hasVisibleRows = (byId: Record<string, { deleted: boolean }>) =>
  Object.values(byId).some((row) => !row.deleted);

function GettingStarted() {
  const [, navigate] = useLocation();
  return (
    <section className="home-page__section" aria-labelledby="getting-started-heading">
      <h2 id="getting-started-heading">Getting started</h2>
      <ul className="home-page__list">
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

function Section({
  id,
  title,
  action,
  children,
}: {
  id: string;
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="home-page__section" aria-labelledby={id}>
      <div className="home-page__heading-row">
        <h2 id={id}>{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

/** Grace days for every bill and debt, by id, so we know how late a payment really is. */
function useGraceDaysByItemId(): Record<string, number> {
  const billsById = useBillsStore((state) => state.byId);
  const debtsById = useDebtsStore((state) => state.byId);
  return useMemo(() => {
    const graceDays: Record<string, number> = {};
    for (const item of [...Object.values(billsById), ...Object.values(debtsById)]) {
      graceDays[item.id] = item.graceDays;
    }
    return graceDays;
  }, [billsById, debtsById]);
}

function Dashboard({ today }: { today: PlainDate }) {
  const [, navigate] = useLocation();
  const { periods, periodId } = usePeriodChoice(today);
  const totals = usePeriodTotals(periodId);
  const limitSummaries = useLimitSummaries(periodId).filter(
    ({ summary }) => summary.limitCents !== null,
  );
  const occurrences = useBillOccurrencesStore(
    useShallow((state) => Object.values(state.byId).filter((row) => !row.deleted)),
  );
  const graceDaysByItemId = useGraceDaysByItemId();
  const debts = useDebts();
  const paidByDebt = usePaidByDebt();
  const locations = useMoneyLocationsStore(
    useShallow((state) => Object.values(state.byId).filter((row) => !row.deleted)),
  );

  const overdue = listOverdue(occurrences, today, graceDaysByItemId);
  const upcoming = listUpcoming(occurrences, today, UPCOMING_DAYS);
  const health = getPeriodHealth({
    incomeCents: totals.incomeIn,
    freeToSpendCents: totals.freeToSpend,
    limits: limitSummaries.map(({ summary, status }) => ({
      categoryName: summary.categoryName,
      status,
    })),
    overdue: overdue.map(({ occurrence, payBy, isPastGrace }) => ({
      name: occurrence.name,
      payBy,
      isPastGrace,
    })),
  });
  const needsBalancing = useNeedsBalancing(today);
  const locationsTotal = locations.reduce((sum, location) => sum + location.balanceCents, 0);

  return (
    <div className="home-page__dashboard">
      <StatusBanner level={health.level} reasons={health.reasons} />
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
      <PeriodSummary totals={totals} showStatus={false} />
      <Section id="overdue-heading" title="Unpaid & overdue">
        {overdue.length === 0 ? (
          <EmptyState title="Nothing overdue" />
        ) : (
          <OccurrenceList
            occurrences={overdue.map(({ occurrence }) => occurrence)}
            periods={periods}
            today={today}
          />
        )}
      </Section>
      <Section id="upcoming-heading" title={`Due in the next ${UPCOMING_DAYS} days`}>
        {upcoming.length === 0 ? (
          <EmptyState title={`Nothing due in the next ${UPCOMING_DAYS} days`} />
        ) : (
          <OccurrenceList occurrences={upcoming} periods={periods} today={today} />
        )}
      </Section>
      {limitSummaries.length > 0 && (
        <Section
          id="limits-heading"
          title="Everyday spending"
          action={
            <Button variant="quiet" onPress={() => navigate('/spending')}>
              See spending
            </Button>
          }
        >
          <ul className="home-page__cards">
            {limitSummaries.map(({ summary, status }) => (
              <LimitCard key={summary.categoryId} summary={summary} status={status} />
            ))}
          </ul>
        </Section>
      )}
      {debts.length > 0 && (
        <Section id="debts-heading" title="Paying off debt">
          <ul className="home-page__cards">
            {debts.map((debt) => (
              <DebtCard
                key={debt.id}
                name={debt.name}
                balanceCents={debt.balanceCents}
                aprPercent={debt.aprPercent}
                paidCents={paidByDebt[debt.id] ?? 0}
                payoff={estimatePayoff(debt, today)}
              />
            ))}
          </ul>
        </Section>
      )}
      {locations.length > 0 && (
        <StatCard
          label="Where our money is"
          value={formatMoney(locationsTotal)}
          detail={locations.map((location) => location.nickname).join(', ')}
        />
      )}
    </div>
  );
}

export function HomePage() {
  const today = todayPlainDate();
  const hasBills = useBillsStore((state) => hasVisibleRows(state.byId));
  const hasDebts = useDebtsStore((state) => hasVisibleRows(state.byId));
  return (
    <>
      <h1 className="visually-hidden">Home</h1>
      {hasBills || hasDebts ? <Dashboard today={today} /> : <GettingStarted />}
      <AddPurchaseButton today={today} />
    </>
  );
}

export default HomePage;
