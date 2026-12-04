import { useLocation } from 'wouter';
import { Button } from '../../components/Button';
import { BillsSection } from './BillsSection';
import { DebtsSection } from './DebtsSection';
import './BillsPage.css';

export function BillsPage() {
  const [, navigate] = useLocation();
  return (
    <>
      <h1>Bills</h1>
      <p>Set up bills and debts once, and Budget Buddy fills in every pay period.</p>
      <BillsSection />
      <DebtsSection />
      <section className="bills-page__section" aria-labelledby="plan-balance">
        <h2 id="plan-balance">Even out paychecks</h2>
        <p>
          See a suggestion for spreading bills so each paycheck carries about the same amount.
          Nothing changes until you say so.
        </p>
        <Button onPress={() => navigate('/bills/balance')}>Balance my bills</Button>
      </section>
    </>
  );
}

export default BillsPage;
