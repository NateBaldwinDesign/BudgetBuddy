import { useState } from 'react';
import { BottomSheet } from '../../components/BottomSheet';
import { Button } from '../../components/Button';
import { ChoiceGroup } from '../../components/ChoiceGroup';
import { Select } from '../../components/Select';
import type { LeftoverDecision } from '../../data/stores/leftoverActions';
import { formatMoney } from '../../functions/formatMoney';
import { formatDateRange } from '../../functions/formatShortDate';
import type { PlainDate } from '../../functions/plainDate';
import './LeftoverPrompt.css';

type Choice = LeftoverDecision['choice'];

export interface LeftoverPromptProps {
  startDate: PlainDate;
  endDate: PlainDate;
  /** Below zero when we spent more than came in. */
  leftoverCents: number;
  goals: readonly { id: string; name: string }[];
  onDecide: (decision: LeftoverDecision) => void;
  /** Closing without choosing: we'll be asked again next time. */
  onLater: () => void;
}

const HINTS: Record<Choice, string> = {
  rolled: 'Shows up as “From last paycheck” on the next paycheck.',
  saved: 'Adds it to a savings goal.',
  left: 'It won’t carry into the next paycheck.',
};

/** Asks what to do with a finished pay period's leftover money (or shortfall). */
export function LeftoverPrompt({
  startDate,
  endDate,
  leftoverCents,
  goals,
  onDecide,
  onLater,
}: LeftoverPromptProps) {
  const [choice, setChoice] = useState<Choice>(leftoverCents === 0 ? 'left' : 'rolled');
  const [goalId, setGoalId] = useState<string | null>(goals[0]?.id ?? null);
  const isShort = leftoverCents < 0;
  const options = isShort
    ? [
        { value: 'rolled' as const, label: 'Carry it over' },
        { value: 'left' as const, label: 'Leave it' },
      ]
    : [
        { value: 'rolled' as const, label: 'Roll over' },
        { value: 'saved' as const, label: 'Save it' },
        { value: 'left' as const, label: 'Leave it' },
      ];
  const decide = () => onDecide(choice === 'saved' ? { choice, goalId } : { choice });

  return (
    <BottomSheet
      title={`${formatDateRange(startDate, endDate)} is done`}
      isOpen
      onOpenChange={(isOpen) => {
        if (!isOpen) onLater();
      }}
      footer={
        <Button variant="primary" isFullWidth onPress={decide}>
          Done
        </Button>
      }
    >
      <div className="leftover-prompt">
        {leftoverCents === 0 ? (
          <p>Nothing left over and nothing short. Nice and even.</p>
        ) : (
          <>
            <p className="leftover-prompt__message">
              {isShort
                ? `We were short by ${formatMoney(-leftoverCents)}. Carry it into the next paycheck?`
                : `You have ${formatMoney(leftoverCents)} left. What should we do with it?`}
            </p>
            <ChoiceGroup
              label="Leftover money"
              options={options}
              value={choice}
              onChange={setChoice}
            />
            <p className="leftover-prompt__hint">
              {isShort && choice === 'rolled'
                ? 'Takes it out of the next paycheck’s money in.'
                : HINTS[choice]}
            </p>
            {choice === 'saved' &&
              (goals.length > 0 ? (
                <Select
                  label="Savings goal"
                  options={goals.map((goal) => ({ value: goal.id, label: goal.name }))}
                  value={goalId}
                  onChange={setGoalId}
                />
              ) : (
                <p className="leftover-prompt__hint">
                  We’ll start a “Savings” goal for you. You can rename it in More → Savings.
                </p>
              ))}
          </>
        )}
      </div>
    </BottomSheet>
  );
}
