import { useLocation } from 'wouter';
import { Button } from '../../components/Button';
import { BillsSection } from './BillsSection';
import { DebtsSection } from './DebtsSection';
import { IncomeSection } from './IncomeSection';
import './PlanPage.css';

export function PlanPage() {
  const [, navigate] = useLocation();
  return (
    <>
      <h1>Plan</h1>
      <p>Set up money that repeats once, and Budget Buddy fills in every pay period.</p>
      <IncomeSection />
      <BillsSection />
      <DebtsSection />
      <section className="plan-page__section" aria-labelledby="plan-balance">
        <h2 id="plan-balance">Even out paychecks</h2>
        <p>
          See a suggestion for spreading bills so each paycheck carries about the same amount.
          Nothing changes until you say so.
        </p>
        <Button onPress={() => navigate('/plan/balance')}>Balance my bills</Button>
      </section>
    </>
  );
}

export default PlanPage;
