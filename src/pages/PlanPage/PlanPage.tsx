import { BillsSection } from './BillsSection';
import { IncomeSection } from './IncomeSection';
import './PlanPage.css';

export function PlanPage() {
  return (
    <>
      <h1>Plan</h1>
      <p>Set up money that repeats once, and Budget Buddy fills in every pay period.</p>
      <IncomeSection />
      <BillsSection />
    </>
  );
}

export default PlanPage;
