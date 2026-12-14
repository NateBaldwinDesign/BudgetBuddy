import { useState } from 'react';
import { BottomSheet } from '../../components/BottomSheet';
import { Button } from '../../components/Button';
import { ChoiceGroup } from '../../components/ChoiceGroup';
import { DateField } from '../../components/DateField';
import { MoneyField } from '../../components/MoneyField';
import { TextField } from '../../components/TextField';
import type { SavingsGoal } from '../../data/schemas';
import { removeSavingsGoal, saveSavingsGoal } from '../../data/stores/savingsActions';
import {
  FREQUENCY_OPTIONS,
  MONTH_PAYCHECK_HINTS,
  MONTH_PAYCHECK_OPTIONS,
} from '../../functions/monthPaycheckOptions';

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
  const [regularAmountCents, setRegularAmountCents] = useState<number | null>(
    goal?.regularAmountCents || null,
  );
  const [frequency, setFrequency] = useState<SavingsGoal['frequency']>(
    goal?.frequency ?? 'paycheck',
  );
  const [monthPaycheck, setMonthPaycheck] = useState<SavingsGoal['monthPaycheck']>(
    goal?.monthPaycheck ?? 'split',
  );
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
      regularAmountCents: regularAmountCents ?? 0,
      frequency,
      monthPaycheck,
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
        <ChoiceGroup
          label="How often"
          options={FREQUENCY_OPTIONS}
          value={frequency}
          onChange={setFrequency}
        />
        {frequency === 'month' && (
          <>
            <ChoiceGroup
              label="Which paycheck"
              options={MONTH_PAYCHECK_OPTIONS}
              value={monthPaycheck}
              onChange={setMonthPaycheck}
            />
            <p className="savings-page__hint">{MONTH_PAYCHECK_HINTS[monthPaycheck]}</p>
          </>
        )}
        <MoneyField
          label={frequency === 'month' ? 'Save each month' : 'Save each paycheck'}
          valueCents={regularAmountCents}
          onChange={setRegularAmountCents}
          description="Shows up on each paycheck to check off as saved. Leave empty to save only when you choose."
        />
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
