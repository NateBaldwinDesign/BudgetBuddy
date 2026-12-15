import { useState, type FormEvent } from 'react';
import { Button } from '../../components/Button';
import { ChoiceGroup } from '../../components/ChoiceGroup';
import { DateField } from '../../components/DateField';
import { MoneyField } from '../../components/MoneyField';
import { Select } from '../../components/Select';
import { TextField } from '../../components/TextField';
import { formatMoney } from '../../functions/formatMoney';
import type { PlainDate } from '../../functions/plainDate';
import './SavingsForm.css';

export interface SavingsFormValues {
  goalId: string;
  amountCents: number;
  date: PlainDate;
  note: string;
  isTransferred: boolean;
}

export interface SavingsFormProps {
  goals: readonly { id: string; name: string }[];
  status?: 'loading' | 'ready' | 'error';
  onRetry?: () => void;
  today: PlainDate;
  initialValues?: Partial<SavingsFormValues>;
  recordedCents?: number;
  isSaving?: boolean;
  errorMessage?: string | null;
  onSubmit: (values: SavingsFormValues) => void;
  onCancel?: () => void;
  onDelete?: () => void;
}

export function SavingsForm({
  goals,
  status = 'ready',
  onRetry,
  today,
  initialValues,
  recordedCents = 0,
  isSaving = false,
  errorMessage,
  onSubmit,
  onCancel,
  onDelete,
}: SavingsFormProps) {
  const [goalId, setGoalId] = useState<string | null>(initialValues?.goalId ?? null);
  const [amountCents, setAmountCents] = useState<number | null>(initialValues?.amountCents ?? null);
  const [date, setDate] = useState(initialValues?.date ?? today);
  const [note, setNote] = useState(initialValues?.note ?? '');
  const [transferStatus, setTransferStatus] = useState(
    initialValues?.isTransferred ? 'transferred' : 'planned',
  );
  const [hasRevisedChoice, setHasRevisedChoice] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const changedRecordedAmount = Boolean(
    initialValues?.isTransferred && amountCents !== initialValues.amountCents,
  );
  const needsChoice = changedRecordedAmount && !hasRevisedChoice;
  const validGoal = goals.some((goal) => goal.id === goalId);
  const cannotSave = status !== 'ready' || goals.length === 0;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (isSaving) return;
    if (
      cannotSave ||
      !validGoal ||
      !goalId ||
      !amountCents ||
      amountCents <= 0 ||
      !date ||
      needsChoice
    ) {
      setShowErrors(true);
      return;
    }
    onSubmit({
      goalId,
      amountCents,
      date,
      note: note.trim(),
      isTransferred: transferStatus === 'transferred',
    });
  };
  return (
    <form className="savings-form" onSubmit={submit} noValidate>
      <MoneyField
        label="Amount"
        valueCents={amountCents}
        isDisabled={isSaving}
        onChange={(amount) => {
          setAmountCents(amount);
          setHasRevisedChoice(false);
        }}
        errorMessage={
          showErrors && (!amountCents || amountCents < 0)
            ? 'Enter an amount greater than zero'
            : undefined
        }
      />
      <p>
        Reserves money in this paycheck without counting as spending or using an allowance. Only
        money marked transferred adds to your saved balance. This does not move money at your bank.
      </p>
      {status === 'loading' ? (
        <p role="status">Loading savings goals…</p>
      ) : status === 'error' ? (
        <>
          <p role="alert">Savings goals could not load. Try again.</p>
          {onRetry && <Button onPress={onRetry}>Retry</Button>}
        </>
      ) : goals.length === 0 ? (
        <p>Add a savings goal on the Savings page first.</p>
      ) : (
        <Select
          label="Savings goal"
          options={goals.map((goal) => ({ value: goal.id, label: goal.name }))}
          value={goalId}
          onChange={setGoalId}
          placeholder="Pick a goal"
          isDisabled={isSaving || Boolean(initialValues?.goalId)}
          errorMessage={showErrors && !validGoal ? 'Pick a savings goal' : undefined}
        />
      )}
      <ChoiceGroup
        label="Transfer status"
        value={needsChoice ? '' : transferStatus}
        isDisabled={isSaving}
        options={[
          { value: 'planned', label: 'Planned — not transferred yet' },
          { value: 'transferred', label: 'Transferred' },
        ]}
        onChange={(value) => {
          setTransferStatus(value);
          setHasRevisedChoice(true);
        }}
      />
      {showErrors && needsChoice && (
        <p role="alert">Choose whether the revised amount has been transferred.</p>
      )}
      {recordedCents > 0 && transferStatus === 'planned' && (
        <p>
          {formatMoney(recordedCents)} is already recorded as transferred. Keeping this planned
          retains that recorded amount; only the additional money needs transferring.
        </p>
      )}
      <TextField label="Note (optional)" value={note} onChange={setNote} isDisabled={isSaving} />
      <DateField
        label="Date"
        value={date}
        onChange={setDate}
        isDisabled={isSaving}
        errorMessage={showErrors && !date ? 'Pick a date' : undefined}
      />
      {errorMessage && <p role="alert">{errorMessage}</p>}
      <Button type="submit" variant="primary" isFullWidth isDisabled={isSaving || cannotSave}>
        {isSaving ? 'Saving…' : 'Save transfer'}
      </Button>
      {onCancel && (
        <Button variant="quiet" isDisabled={isSaving} onPress={onCancel}>
          Cancel
        </Button>
      )}
      {onDelete && (
        <Button variant="danger" isDisabled={isSaving} onPress={onDelete}>
          Cancel savings entry
        </Button>
      )}
    </form>
  );
}
