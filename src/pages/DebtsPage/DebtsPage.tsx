import { DebtsSection } from './DebtsSection';
import './DebtsPage.css';

/** Loans, credit cards, and money owed: balances, payments, and payoff estimates. */
export function DebtsPage() {
  return (
    <>
      <h1>Debts</h1>
      <p>
        Add each loan or credit card once with its payment schedule. Payments show up in every
        paycheck like bills, and the balance goes down as you pay.
      </p>
      <DebtsSection />
    </>
  );
}

export default DebtsPage;
