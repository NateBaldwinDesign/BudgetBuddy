import { useLocation } from 'wouter';
import { ListRow } from '../../components/ListRow';
import { useBillsStore, useDebtsStore } from '../../data/stores/entityStores';
import { todayPlainDate } from '../../functions/plainDate';
import { AddPurchaseButton } from '../../views/PurchaseSheet';
import './HomePage.css';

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
          onPress={() => navigate('/plan')}
        />
        <ListRow
          title="Bring in your old sheet"
          subtitle="Copy bills from your current pay-period tabs."
          onPress={() => navigate('/plan')}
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

export function HomePage() {
  const hasBills = useBillsStore((state) => hasVisibleRows(state.byId));
  const hasDebts = useDebtsStore((state) => hasVisibleRows(state.byId));
  return (
    <>
      <h1>Home</h1>
      {hasBills || hasDebts ? <p>Your paycheck summary will appear here.</p> : <GettingStarted />}
      <AddPurchaseButton today={todayPlainDate()} />
    </>
  );
}

export default HomePage;
