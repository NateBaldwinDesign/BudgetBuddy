import { PiggyBank } from 'lucide-react';
import { useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { Button } from '../../components/Button';
import { EmptyState } from '../../components/EmptyState';
import { SavingsGoalCard } from '../../components/SavingsGoalCard';
import type { SavingsGoal } from '../../data/schemas';
import { useSavingsGoalsStore } from '../../data/stores/entityStores';
import { listVisible } from '../../data/stores/listPeriods';
import { describeGoalPlan } from '../../functions/planGoalSavings';
import { GoalSheet } from './GoalSheet';
import { MoveMoneySheet } from './MoveMoneySheet';
import './SavingsPage.css';

type OpenSheet = { kind: 'goal'; goal: SavingsGoal | null } | { kind: 'move'; goal: SavingsGoal };

export function SavingsPage() {
  const goals = useSavingsGoalsStore(useShallow((state) => listVisible(state.byId)));
  const [sheet, setSheet] = useState<OpenSheet | null>(null);
  const close = () => setSheet(null);
  const addButton = (
    <Button variant="primary" onPress={() => setSheet({ kind: 'goal', goal: null })}>
      Add a goal
    </Button>
  );

  return (
    <>
      <h1>Savings goals</h1>
      {goals.length === 0 ? (
        <EmptyState
          icon={<PiggyBank />}
          title="No savings goals yet"
          message="Add a goal, like a trip or a rainy-day fund. Leftover money can go here at the end of each paycheck."
          action={addButton}
        />
      ) : (
        <>
          <ul className="savings-page__list" aria-label="Savings goals">
            {goals.map((goal) => (
              <SavingsGoalCard
                key={goal.id}
                name={goal.name}
                balanceCents={goal.balanceCents}
                targetCents={goal.targetCents}
                targetDate={goal.targetDate}
                href={`/savings/${goal.id}`}
                planLabel={describeGoalPlan(goal) ?? undefined}
                onMoveMoney={() => setSheet({ kind: 'move', goal })}
                onEdit={() => setSheet({ kind: 'goal', goal })}
              />
            ))}
          </ul>
          {addButton}
        </>
      )}
      {sheet?.kind === 'goal' && <GoalSheet goal={sheet.goal} onClose={close} />}
      {sheet?.kind === 'move' && <MoveMoneySheet goal={sheet.goal} onClose={close} />}
    </>
  );
}

export default SavingsPage;
