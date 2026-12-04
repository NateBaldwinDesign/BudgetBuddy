import { useState } from 'react';
import { Link, useLocation } from 'wouter';
import { applyBalanceMoves, suggestBillBalance } from '../../data/stores/balanceActions';
import type { BalanceMove } from '../../functions/suggestBalance';
import { BalanceReview } from '../../views/BalanceReview';

/** Suggests how to spread bills across the next few paychecks, and applies the moves we accept. */
export function BalancePage() {
  const [, navigate] = useLocation();
  const [suggestion] = useState(() => suggestBillBalance());
  const [isApplying, setIsApplying] = useState(false);
  const [movedCount, setMovedCount] = useState<number | null>(null);

  const handleApply = async (moves: BalanceMove[]) => {
    setIsApplying(true);
    await applyBalanceMoves(moves);
    setIsApplying(false);
    setMovedCount(moves.length);
  };

  return (
    <>
      <Link href="/bills">← Bills</Link>
      <h1>Balance my bills</h1>
      {movedCount === null ? (
        <>
          <p>
            We looked at this paycheck and the next five (about 3 months), and found a way to make
            their bill totals more even. Pick the changes you want.
          </p>
          <BalanceReview
            suggestion={suggestion}
            onApply={(moves) => void handleApply(moves)}
            onCancel={() => navigate('/bills')}
            isPending={isApplying}
          />
        </>
      ) : (
        <>
          <p role="status">
            Moved {movedCount} {movedCount === 1 ? 'bill' : 'bills'}. Their due dates didn’t change.
          </p>
          <Link href="/paycheck">See this paycheck</Link>
        </>
      )}
    </>
  );
}

export default BalancePage;
