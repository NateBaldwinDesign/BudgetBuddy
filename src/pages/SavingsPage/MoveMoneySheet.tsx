import { useState } from 'react';
import { BottomSheet } from '../../components/BottomSheet';
import { Button } from '../../components/Button';
import { ChoiceGroup } from '../../components/ChoiceGroup';
import { MoneyField } from '../../components/MoneyField';
import { TextField } from '../../components/TextField';
import type { SavingsGoal } from '../../data/schemas';
import { addSavingsActivity } from '../../data/stores/savingsActions';
import { todayPlainDate } from '../../functions/plainDate';

const DIRECTIONS = [
  { value: 'add', label: 'Add' },
  { value: 'takeOut', label: 'Take out' },
] as const;

/** Add money to a goal or take some out, with an optional note. */
export function MoveMoneySheet({ goal, onClose }: { goal: SavingsGoal; onClose: () => void }) {
  const [direction, setDirection] = useState<'add' | 'takeOut'>('add');
  const [amountCents, setAmountCents] = useState<number | null>(null);
  const [note, setNote] = useState('');
  const [showErrors, setShowErrors] = useState(false);
  const isMissing = amountCents === null || amountCents === 0;

  const save = () => {
    if (amountCents === null || amountCents === 0) {
      setShowErrors(true);
      return;
    }
    void addSavingsActivity({
      goalId: goal.id,
      amountCents: direction === 'add' ? amountCents : -amountCents,
      date: todayPlainDate(),
      note: note.trim(),
    });
    onClose();
  };

  return (
    <BottomSheet
      title={goal.name}
      isOpen
      onOpenChange={(isOpen) => {
        if (!isOpen) onClose();
      }}
      footer={
        <Button variant="primary" isFullWidth onPress={save}>
          Save
        </Button>
      }
    >
      <div className="savings-page__form">
        <ChoiceGroup
          label="Add or take out"
          options={DIRECTIONS}
          value={direction}
          onChange={setDirection}
        />
        <MoneyField
          label="Amount"
          valueCents={amountCents}
          onChange={setAmountCents}
          isRequired
          {...(showErrors && isMissing && { errorMessage: 'Enter an amount.' })}
        />
        <TextField label="Note (optional)" value={note} onChange={setNote} />
      </div>
    </BottomSheet>
  );
}
