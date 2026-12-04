import { Link } from 'wouter';
import { StatCard } from '../../components/StatCard';
import { useDebtsStore } from '../../data/stores/entityStores';
import { formatMoney } from '../../functions/formatMoney';
import { todayPlainDate } from '../../functions/plainDate';
import { DebtPayoffPlanner } from '../../views/DebtPayoffPlanner';
import './DebtDetailPage.css';

export interface DebtDetailPageProps {
  params: { id: string };
}

/** One debt on its own page: where it stands, and how different payments would pay it off. */
export function DebtDetailPage({ params }: DebtDetailPageProps) {
  const status = useDebtsStore((state) => state.status);
  const debt = useDebtsStore((state) => state.byId[params.id]);
  const backLink = <Link href="/debts">← Debts</Link>;

  if (!debt || debt.deleted) {
    if (status === 'idle' || status === 'loading') {
      return (
        <>
          {backLink}
          <p role="status">Loading…</p>
        </>
      );
    }
    return (
      <>
        {backLink}
        <h1>Debt not found</h1>
        <p>It may have been deleted. Go back to Debts to see the rest.</p>
      </>
    );
  }

  return (
    <div className="debt-detail-page">
      {backLink}
      <h1>{debt.name}</h1>
      <div className="debt-detail-page__stats">
        <StatCard label="Left to pay" value={formatMoney(debt.balanceCents)} />
        <StatCard label="Interest rate" value={`${debt.aprPercent}%`} detail="per year (APR)" />
        <StatCard label="Your payment" value={formatMoney(debt.plannedPaymentCents)} />
      </div>
      <DebtPayoffPlanner debt={debt} today={todayPlainDate()} />
    </div>
  );
}

export default DebtDetailPage;
