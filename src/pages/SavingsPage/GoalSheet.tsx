import { useState } from 'react';
import { BottomSheet } from '../../components/BottomSheet';
import { Button } from '../../components/Button';
import { DateField } from '../../components/DateField';
import { MoneyField } from '../../components/MoneyField';
import { TextField } from '../../components/TextField';
import type { SavingsGoal } from '../../data/schemas';
import { removeSavingsGoal, saveSavingsGoal } from '../../data/stores/savingsActions';

export interface GoalSheetProps {
  /** The goal to edit, or null to add one. */
  goal: SavingsGoal | null;
  onClose: () => void;
}

/** Add or edit a goal. The balance is only typed in when adding; after that it moves with activity. */
export function GoalSheet({ goal, onClose }: GoalSheetProps) {
  const [name, setName] = useState(goal?.name ?? '');
  const [balanceCents, setBalanceCents] = useState<number | null>(null);
  const [targetCents, setTargetCents] = useState<number | null>(goal?.targetCents ?? null);
  const [targetDate, setTargetDate] = useState(goal?.targetDate ?? '');
  const [showErrors, setShowErrors] = useState(false);

  const save = () => {
    if (name.trim() === '') {
      setShowErrors(true);
      return;
    }
    void saveSavingsGoal({
      ...(goal && { id: goal.id }),
      name: name.trim(),
      balanceCents: goal ? goal.balanceCents : (balanceCents ?? 0),
      targetCents,
      targetDate: targetDate === '' ? null : targetDate,
    });
    onClose();
  };

  return (
    <BottomSheet
      title={goal ? `Edit ${goal.name}` : 'Add a goal'}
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
        <TextField
          label="Name"
          value={name}
          onChange={setName}
          isRequired
          {...(showErrors && name.trim() === '' && { errorMessage: 'Give the goal a name.' })}
        />
        {!goal && (
          <MoneyField label="Saved so far" valueCents={balanceCents} onChange={setBalanceCents} />
        )}
        <MoneyField label="Target (optional)" valueCents={targetCents} onChange={setTargetCents} />
        <DateField label="Target date (optional)" value={targetDate} onChange={setTargetDate} />
        {goal && (
          <Button
            variant="danger"
            onPress={() => {
              void removeSavingsGoal(goal.id);
              onClose();
            }}
          >
            Delete goal
          </Button>
        )}
      </div>
    </BottomSheet>
  );
}
